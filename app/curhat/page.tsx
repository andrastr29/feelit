"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/hooks/useAuth";

// Tipe untuk conversation dari API
interface Conversation {
  id: string;
  title: string | null;
  mood: string | null;
  createdAt: string;
  updatedAt: string;
  lastMessagePreview: string | null;
}

// Tipe untuk pesan dalam chat
interface Message {
  id: string;
  role: "user" | "ai";
  content: string;
}

// Options untuk profil ringan
const GENDER_OPTIONS = [
  { value: "", label: "Pilih..." },
  { value: "female", label: "Perempuan" },
  { value: "male", label: "Laki-laki" },
  { value: "nonbinary", label: "Lainnya" },
  { value: "prefer_not_say", label: "Tidak mau bilang" },
];

const AGE_GROUP_OPTIONS = [
  { value: "", label: "Pilih..." },
  { value: "teen_13_17", label: "13–17" },
  { value: "young_adult_18_24", label: "18–24" },
  { value: "adult_25_34", label: "25–34" },
  { value: "adult_35_49", label: "35–49" },
  { value: "senior_50_plus", label: "50+" },
  { value: "prefer_not_say", label: "Tidak mau bilang" },
];

// Helper: konversi role dari API ke format lokal
const mapRole = (apiRole: string): "user" | "ai" => {
  return apiRole === "USER" ? "user" : "ai";
};

// Helper: format waktu relatif
const formatRelativeTime = (dateString: string): string => {
  const date = new Date(dateString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) return "Baru saja";
  if (diffMins < 60) return `${diffMins}m`;
  if (diffHours < 24) return `${diffHours}h`;
  if (diffDays < 7) return `${diffDays}d`;
  
  return date.toLocaleDateString("id-ID", { day: "numeric", month: "short" });
};

export default function CurhatPage() {
  // Auth hook
  const { currentUser, isCheckingAuth, profile, isLoadingProfile, logout, refreshProfile } = useAuth(true);

  // State management chat
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState<string>("");
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isInitializing, setIsInitializing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  
  // State untuk daftar conversations & menu
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [isMenuOpen, setIsMenuOpen] = useState<boolean>(false);
  const [menuSection, setMenuSection] = useState<"chats" | "settings">("chats");
  
  // State untuk profil ringan
  const [profileGender, setProfileGender] = useState<string>("");
  const [profileAgeGroup, setProfileAgeGroup] = useState<string>("");
  const [profileUsername, setProfileUsername] = useState<string>("");
  const [usernameInput, setUsernameInput] = useState<string>("");
  const [isProfileSaving, setIsProfileSaving] = useState<boolean>(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  
  // State untuk consent modal (allowTraining)
  const [showConsentModal, setShowConsentModal] = useState<boolean>(false);
  const [isSubmittingConsent, setIsSubmittingConsent] = useState<boolean>(false);
  const [allowTrainingSetting, setAllowTrainingSetting] = useState<boolean | null>(null);
  
  // State untuk age group modal (required sebelum bisa chat)
  const [showAgeGroupModal, setShowAgeGroupModal] = useState<boolean>(false);
  const [pendingAgeGroup, setPendingAgeGroup] = useState<string>("");
  
  // State untuk edit/delete conversation
  const [editingConversationId, setEditingConversationId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState<string>("");
  const [isSavingTitle, setIsSavingTitle] = useState<boolean>(false);
  const [deletingConversationId, setDeletingConversationId] = useState<string | null>(null);
  
  // Ref untuk auto-scroll
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Auto scroll ke bawah saat ada pesan baru
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Inisialisasi conversation saat user sudah ada
  const initializeConversation = useCallback(async (userId: string) => {
    setIsInitializing(true);
    setError(null);

    try {
      // 1. Ambil semua conversations
      const convResponse = await fetch(`/api/chat/conversations?userId=${userId}`);
      
      if (!convResponse.ok) {
        throw new Error("Failed to fetch conversations");
      }

      const convData = await convResponse.json();
      const allConversations: Conversation[] = convData.conversations || [];
      setConversations(allConversations);

      let conversationId: string;

      if (allConversations.length > 0) {
        // Pakai conversation paling baru
        conversationId = allConversations[0].id;
      } else {
        // Buat conversation baru
        const createResponse = await fetch("/api/chat/conversations", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            userId,
            title: null,
            mood: null,
            allowTraining: allowTrainingSetting === true, // Use user's preference
          }),
        });

        if (!createResponse.ok) {
          throw new Error("Failed to create conversation");
        }

        const createData = await createResponse.json();
        conversationId = createData.conversation.id;
        
        // Tambah conversation baru ke list
        setConversations([createData.conversation]);
      }

      setActiveConversationId(conversationId);

      // 2. Ambil messages dari conversation
      const msgResponse = await fetch(
        `/api/chat/messages?conversationId=${conversationId}&userId=${userId}`
      );

      if (!msgResponse.ok) {
        throw new Error("Failed to fetch messages");
      }

      const msgData = await msgResponse.json();
      
      // Map messages ke format lokal
      const mappedMessages: Message[] = (msgData.messages || []).map(
        (msg: { id: string; role: string; content: string }) => ({
          id: msg.id,
          role: mapRole(msg.role),
          content: msg.content,
        })
      );

      setMessages(mappedMessages);
    } catch (err) {
      console.error("Init error:", err);
      setError("Gagal memuat percakapan. Coba refresh halaman ya.");
    } finally {
      setIsInitializing(false);
    }
  }, [allowTrainingSetting]);

  // Panggil initializeConversation setelah currentUser tersedia DAN sudah pilih consent DAN sudah isi ageGroup
  useEffect(() => {
    if (currentUser && !isCheckingAuth && !isLoadingProfile) {
      // Sync profile data ke local state
      if (profile) {
        setProfileGender(profile.gender || "");
        setProfileAgeGroup(profile.ageGroup || "");
        setProfileUsername(profile.username || "");
        setUsernameInput(profile.username || "");
        setAllowTrainingSetting(profile.allowTraining);
        
        // Cek apakah user sudah isi ageGroup (REQUIRED)
        if (!profile.ageGroup) {
          setShowAgeGroupModal(true);
          return;
        }
        
        // Cek apakah user sudah pilih consent
        if (profile.allowTraining === null) {
          // Belum pilih, tampilkan modal
          setShowConsentModal(true);
        } else {
          // Sudah pilih, initialize conversation
          initializeConversation(currentUser.id);
        }
      }
    }
  }, [currentUser, isCheckingAuth, isLoadingProfile, profile, initializeConversation]);

  // Handler untuk submit ageGroup
  const handleAgeGroupSubmit = async () => {
    if (!currentUser || !pendingAgeGroup) return;
    
    setIsProfileSaving(true);
    try {
      const response = await fetch("/api/user/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: currentUser.id,
          ageGroup: pendingAgeGroup,
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to save age group");
      }

      // Update local state
      setProfileAgeGroup(pendingAgeGroup);
      setShowAgeGroupModal(false);
      
      // Refresh profile dan lanjut ke consent check
      await refreshProfile();
    } catch (err) {
      console.error("Age group submit error:", err);
      setProfileError("Gagal menyimpan. Coba lagi ya.");
    } finally {
      setIsProfileSaving(false);
    }
  };

  // Fetch profil ringan - REMOVED karena sudah pakai useAuth hook
  // const fetchProfile = async (userId: string) => { ... }

  // Update profil ringan
  const updateProfile = async (field: "gender" | "ageGroup" | "username", value: string) => {
    if (!currentUser) return;
    
    setIsProfileSaving(true);
    setProfileError(null);

    try {
      const body: { userId: string; gender?: string; ageGroup?: string; username?: string } = {
        userId: currentUser.id,
      };
      
      if (field === "gender") {
        body.gender = value || null as unknown as string;
        setProfileGender(value);
      } else if (field === "ageGroup") {
        body.ageGroup = value || null as unknown as string;
        setProfileAgeGroup(value);
      } else if (field === "username") {
        body.username = value || null as unknown as string;
      }

      const response = await fetch("/api/user/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to update profile");
      }

      // Update local state untuk username
      if (field === "username") {
        setProfileUsername(value);
      }
    } catch (err) {
      console.error("Update profile error:", err);
      setProfileError(err instanceof Error ? err.message : "Gagal menyimpan. Coba lagi ya.");
      // Revert on error - refresh profile dari server
      if (currentUser) {
        refreshProfile();
      }
    } finally {
      setIsProfileSaving(false);
    }
  };

  // Handler untuk submit consent (allowTraining)
  const handleConsentSubmit = async (allowTraining: boolean) => {
    if (!currentUser) return;
    
    setIsSubmittingConsent(true);
    try {
      const response = await fetch("/api/user/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: currentUser.id,
          allowTraining,
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to save consent");
      }

      // Update local state
      setAllowTrainingSetting(allowTraining);
      setShowConsentModal(false);
      
      // Refresh profile dan initialize conversation
      await refreshProfile();
      initializeConversation(currentUser.id);
    } catch (err) {
      console.error("Consent submit error:", err);
      setProfileError("Gagal menyimpan pilihan. Coba lagi ya.");
    } finally {
      setIsSubmittingConsent(false);
    }
  };

  // Handler untuk update allowTraining dari profil
  const handleAllowTrainingToggle = async (newValue: boolean) => {
    if (!currentUser) return;
    
    setIsProfileSaving(true);
    setProfileError(null);
    
    try {
      const response = await fetch("/api/user/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: currentUser.id,
          allowTraining: newValue,
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to update allowTraining");
      }

      setAllowTrainingSetting(newValue);
      await refreshProfile();
    } catch (err) {
      console.error("Update allowTraining error:", err);
      setProfileError("Gagal menyimpan. Coba lagi ya.");
    } finally {
      setIsProfileSaving(false);
    }
  };

  // Fungsi untuk switch ke conversation lain
  const switchConversation = useCallback(async (conversationId: string) => {
    if (!currentUser || conversationId === activeConversationId) return;
    
    setIsInitializing(true);
    setError(null);
    setIsMenuOpen(false);

    try {
      const msgResponse = await fetch(
        `/api/chat/messages?conversationId=${conversationId}&userId=${currentUser.id}`
      );

      if (!msgResponse.ok) {
        throw new Error("Failed to fetch messages");
      }

      const msgData = await msgResponse.json();
      
      const mappedMessages: Message[] = (msgData.messages || []).map(
        (msg: { id: string; role: string; content: string }) => ({
          id: msg.id,
          role: mapRole(msg.role),
          content: msg.content,
        })
      );

      setActiveConversationId(conversationId);
      setMessages(mappedMessages);
    } catch (err) {
      console.error("Switch error:", err);
      setError("Gagal memuat percakapan. Coba lagi ya.");
    } finally {
      setIsInitializing(false);
    }
  }, [currentUser, activeConversationId]);

  // Fungsi untuk buat conversation baru
  const createNewConversation = useCallback(async () => {
    if (!currentUser) return;
    
    setIsInitializing(true);
    setError(null);
    setIsMenuOpen(false);

    try {
      const createResponse = await fetch("/api/chat/conversations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: currentUser.id,
          title: null,
          mood: null,
          allowTraining: allowTrainingSetting === true, // Use user's preference
        }),
      });

      if (!createResponse.ok) {
        throw new Error("Failed to create conversation");
      }

      const createData = await createResponse.json();
      const newConversation: Conversation = createData.conversation;
      
      // Tambah ke awal list
      setConversations((prev) => [newConversation, ...prev]);
      setActiveConversationId(newConversation.id);
      setMessages([]);
    } catch (err) {
      console.error("Create error:", err);
      setError("Gagal membuat percakapan baru. Coba lagi ya.");
    } finally {
      setIsInitializing(false);
    }
  }, [currentUser, allowTrainingSetting]);

  // Handler logout - clear chat state juga
  const handleLogout = () => {
    logout();
    setMessages([]);
    setActiveConversationId(null);
    setConversations([]);
    setIsMenuOpen(false);
  };

  // Handler untuk edit title conversation
  const startEditTitle = (conv: Conversation) => {
    setEditingConversationId(conv.id);
    setEditingTitle(conv.title || "");
  };

  const cancelEditTitle = () => {
    setEditingConversationId(null);
    setEditingTitle("");
  };

  const saveConversationTitle = async () => {
    if (!currentUser || !editingConversationId) return;
    
    setIsSavingTitle(true);
    try {
      const response = await fetch("/api/chat/conversations", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conversationId: editingConversationId,
          userId: currentUser.id,
          title: editingTitle.trim() || null,
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to update title");
      }

      // Update local state
      setConversations((prev) =>
        prev.map((conv) =>
          conv.id === editingConversationId
            ? { ...conv, title: editingTitle.trim() || null }
            : conv
        )
      );
      cancelEditTitle();
    } catch (err) {
      console.error("Save title error:", err);
      setError("Gagal menyimpan judul. Coba lagi ya.");
    } finally {
      setIsSavingTitle(false);
    }
  };

  // Handler untuk delete conversation
  const deleteConversation = async (conversationId: string) => {
    if (!currentUser || deletingConversationId) return;
    
    const confirmed = window.confirm("Yakin ingin menghapus percakapan ini? Semua pesan akan dihapus.");
    if (!confirmed) return;
    
    setDeletingConversationId(conversationId);
    try {
      const response = await fetch("/api/chat/conversations", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conversationId,
          userId: currentUser.id,
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to delete conversation");
      }

      // Update local state
      const remainingConversations = conversations.filter((conv) => conv.id !== conversationId);
      setConversations(remainingConversations);

      // Jika conversation yang dihapus adalah yang aktif, switch ke yang lain atau buat baru
      if (activeConversationId === conversationId) {
        if (remainingConversations.length > 0) {
          switchConversation(remainingConversations[0].id);
        } else {
          // Buat conversation baru
          createNewConversation();
        }
      }
    } catch (err) {
      console.error("Delete conversation error:", err);
      setError("Gagal menghapus percakapan. Coba lagi ya.");
    } finally {
      setDeletingConversationId(null);
    }
  };

  // Handler kirim pesan
  const handleSend = async () => {
    if (!currentUser) {
      setError("Kamu perlu login dulu untuk kirim pesan.");
      return;
    }

    const trimmedInput = input.trim();
    
    // Validasi: input tidak boleh kosong
    if (!trimmedInput) {
      setError("Boleh tulis sedikit dulu ya :)");
      return;
    }

    // Validasi: conversation harus sudah ada
    if (!activeConversationId) {
      setError("Percakapan belum siap. Coba refresh halaman ya.");
      return;
    }

    setInput("");
    // Reset textarea height
    if (textareaRef.current) {
      textareaRef.current.style.height = "40px";
    }
    setError(null);
    setIsLoading(true);

    // Tambah pesan user ke UI sementara (optimistic update)
    const tempUserMessage: Message = {
      id: `temp-${Date.now()}`,
      role: "user",
      content: trimmedInput,
    };
    setMessages((prev) => [...prev, tempUserMessage]);

    try {
      const response = await fetch("/api/chat/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          conversationId: activeConversationId,
          userId: currentUser.id,
          content: trimmedInput,
        }),
      });

      if (!response.ok) {
        throw new Error("Request failed");
      }

      const data = await response.json();
      
      // Ganti pesan temp dengan pesan dari server + tambah AI response
      setMessages((prev) => {
        // Hapus pesan temp
        const withoutTemp = prev.filter((m) => m.id !== tempUserMessage.id);
        
        // Tambah pesan user dan AI dari server
        return [
          ...withoutTemp,
          {
            id: data.userMessage.id,
            role: mapRole(data.userMessage.role),
            content: data.userMessage.content,
          },
          {
            id: data.aiMessage.id,
            role: mapRole(data.aiMessage.role),
            content: data.aiMessage.content,
          },
        ];
      });

      // Update conversation list untuk preview terbaru
      setConversations((prev) =>
        prev.map((conv) =>
          conv.id === activeConversationId
            ? {
                ...conv,
                lastMessagePreview: data.aiMessage.content.slice(0, 50),
                updatedAt: new Date().toISOString(),
              }
            : conv
        )
      );

      // Jika ini pesan pertama, refresh conversations setelah delay untuk ambil title yang di-generate AI
      if (messages.length === 0 || (messages.length === 1 && messages[0].id.startsWith("temp-"))) {
        setTimeout(async () => {
          try {
            const convResponse = await fetch(`/api/chat/conversations?userId=${currentUser.id}`);
            if (convResponse.ok) {
              const convData = await convResponse.json();
              setConversations(convData.conversations || []);
            }
          } catch (err) {
            console.error("Failed to refresh conversations:", err);
          }
        }, 2000); // Delay 2 detik untuk kasih waktu AI generate title
      }
    } catch {
      // Hapus pesan temp jika gagal
      setMessages((prev) => prev.filter((m) => m.id !== tempUserMessage.id));
      setError("Sepertinya ada gangguan sebentar. Boleh coba lagi ya?");
    } finally {
      setIsLoading(false);
    }
  };

  // Handler submit form (untuk Enter key)
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isLoading) {
      handleSend();
    }
  };

  // Handler keyboard (Enter untuk kirim, Shift+Enter untuk newline)
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !isLoading) {
      e.preventDefault();
      handleSend();
    }
  };

  // Loading state saat cek auth
  if (isCheckingAuth) {
    return (
      <div className="h-screen flex items-center justify-center bg-white">
        <div className="flex gap-1">
          <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: "0ms" }}></span>
          <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: "150ms" }}></span>
          <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: "300ms" }}></span>
        </div>
      </div>
    );
  }

  // Jika belum login, tampilkan prompt untuk login
  if (!currentUser) {
    return (
      <div className="h-screen flex flex-col bg-white">
        {/* Simple header */}
        <header className="flex items-center justify-center h-14 border-b border-gray-100">
          <h1 className="text-lg font-semibold text-foreground">feelit</h1>
        </header>
        
        <div className="flex-1 flex items-center justify-center p-6">
          <div className="w-full max-w-sm text-center space-y-6">
            <div className="text-5xl">💭</div>
            <div className="space-y-2">
              <h2 className="text-xl font-semibold text-foreground">
                Ruang curhat anonim
              </h2>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Cerita apa aja ke AI yang siap dengerin. Privasi kamu aman.
              </p>
            </div>
            <div className="space-y-3 pt-2">
              <Link href="/login" className="block">
                <Button className="w-full" size="lg">
                  Masuk
                </Button>
              </Link>
              <p className="text-sm text-muted-foreground">
                Belum punya akun?{" "}
                <Link href="/register" className="text-gray-900 hover:underline font-medium">
                  Daftar
                </Link>
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // User sudah login - tampilkan chat dengan hamburger menu
  return (
    <div className="fixed inset-0 flex flex-col bg-white">
      {/* Age Group Modal - WAJIB isi sebelum bisa chat */}
      {showAgeGroupModal && (
        <div className="fixed inset-0 bg-black/50 z-[100] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6 space-y-5">
            <div className="text-center">
              <div className="text-4xl mb-3">👋</div>
              <h2 className="text-lg font-semibold text-foreground">
                Sebelum mulai...
              </h2>
              <p className="text-sm text-muted-foreground mt-2 leading-relaxed">
                Pilih rentang usiamu biar AI bisa menyesuaikan gaya bahasa.
              </p>
            </div>
            
            <div className="space-y-3">
              <select
                value={pendingAgeGroup}
                onChange={(e) => setPendingAgeGroup(e.target.value)}
                disabled={isProfileSaving}
                className="w-full px-4 py-3 text-sm rounded-xl border-2 border-gray-200 bg-white focus:outline-none focus:border-gray-400 disabled:opacity-50"
              >
                <option value="">Pilih rentang usia...</option>
                <option value="teen_13_17">13–17 tahun</option>
                <option value="young_adult_18_24">18–24 tahun</option>
                <option value="adult_25_34">25–34 tahun</option>
                <option value="adult_35_49">35–49 tahun</option>
                <option value="senior_50_plus">50+ tahun</option>
                <option value="prefer_not_say">Tidak mau bilang</option>
              </select>
              
              <Button
                onClick={handleAgeGroupSubmit}
                disabled={!pendingAgeGroup || isProfileSaving}
                className="w-full py-3"
              >
                {isProfileSaving ? "Menyimpan..." : "Lanjutkan"}
              </Button>
            </div>
            
            <p className="text-xs text-muted-foreground/70 text-center">
              Bisa diubah kapan saja di menu Pengaturan.
            </p>
            
            {profileError && (
              <p className="text-xs text-red-500 text-center">{profileError}</p>
            )}
          </div>
        </div>
      )}

      {/* Consent Modal - WAJIB pilih sebelum bisa chat */}
      {showConsentModal && (
        <div className="fixed inset-0 bg-black/50 z-[100] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6 space-y-5">
            <div className="text-center">
              <div className="text-4xl mb-3">🔒</div>
              <h2 className="text-lg font-semibold text-foreground">
                Privasi Datamu
              </h2>
              <p className="text-sm text-muted-foreground mt-2 leading-relaxed">
                Pilih bagaimana data percakapanmu dikelola.
              </p>
            </div>
            
            <div className="space-y-3">
              <button
                onClick={() => handleConsentSubmit(false)}
                disabled={isSubmittingConsent}
                className="w-full p-4 rounded-xl border-2 border-gray-200 hover:border-gray-400 hover:bg-gray-50 transition-all text-left disabled:opacity-50"
              >
                <div className="flex items-start gap-3">
                  <span className="text-2xl">🔐</span>
                  <div>
                    <p className="font-medium text-foreground">Privat & Terenkripsi</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      Curhatanmu di-enkripsi. Admin tidak bisa baca.
                    </p>
                  </div>
                </div>
              </button>
              
              <button
                onClick={() => handleConsentSubmit(true)}
                disabled={isSubmittingConsent}
                className="w-full p-4 rounded-xl border-2 border-gray-200 hover:border-gray-400 hover:bg-gray-50 transition-all text-left disabled:opacity-50"
              >
                <div className="flex items-start gap-3">
                  <span className="text-2xl">💝</span>
                  <div>
                    <p className="font-medium text-foreground">Bantu Tingkatkan AI</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      Data bisa dipakai training. Identitas tetap anonim.
                    </p>
                  </div>
                </div>
              </button>
            </div>
            
            <p className="text-xs text-muted-foreground/70 text-center">
              Bisa diubah kapan saja di menu Pengaturan.
            </p>
            
            {isSubmittingConsent && (
              <p className="text-xs text-gray-500 text-center">Menyimpan...</p>
            )}
          </div>
        </div>
      )}

      {/* Slide-out Menu (ChatGPT style) */}
      {isMenuOpen && (
        <>
          {/* Overlay */}
          <div
            className="fixed inset-0 bg-black/30 z-40"
            onClick={() => setIsMenuOpen(false)}
          />
          
          {/* Menu Panel */}
          <div className="fixed left-0 top-0 bottom-0 w-80 max-w-[85vw] bg-white z-50 flex flex-col shadow-2xl">
            {/* Menu Header */}
            <div className="flex items-center justify-between p-4 border-b border-gray-100">
              <h2 className="font-semibold text-foreground">feelit</h2>
              <button
                onClick={() => setIsMenuOpen(false)}
                className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5 text-muted-foreground">
                  <path fillRule="evenodd" d="M5.47 5.47a.75.75 0 011.06 0L12 10.94l5.47-5.47a.75.75 0 111.06 1.06L13.06 12l5.47 5.47a.75.75 0 11-1.06 1.06L12 13.06l-5.47 5.47a.75.75 0 01-1.06-1.06L10.94 12 5.47 6.53a.75.75 0 010-1.06z" clipRule="evenodd" />
                </svg>
              </button>
            </div>

            {/* Menu Tabs */}
            <div className="flex border-b border-gray-100">
              <button
                onClick={() => setMenuSection("chats")}
                className={`flex-1 py-3 text-sm font-medium transition-colors ${
                  menuSection === "chats"
                    ? "text-gray-900 border-b-2 border-gray-900"
                    : "text-gray-500 hover:text-gray-700"
                }`}
              >
                💬 Percakapan
              </button>
              <button
                onClick={() => setMenuSection("settings")}
                className={`flex-1 py-3 text-sm font-medium transition-colors ${
                  menuSection === "settings"
                    ? "text-gray-900 border-b-2 border-gray-900"
                    : "text-gray-500 hover:text-gray-700"
                }`}
              >
                ⚙️ Pengaturan
              </button>
            </div>

            {/* Menu Content */}
            <div className="flex-1 overflow-y-auto">
              {menuSection === "chats" ? (
                <div className="p-3 space-y-2">
                  {/* New Chat Button */}
                  <button
                    onClick={createNewConversation}
                    disabled={isInitializing}
                    className="w-full flex items-center gap-3 px-4 py-3 rounded-xl bg-gray-100 text-gray-800 hover:bg-gray-200 transition-colors text-sm font-medium disabled:opacity-50"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
                      <path fillRule="evenodd" d="M12 3.75a.75.75 0 01.75.75v6.75h6.75a.75.75 0 010 1.5h-6.75v6.75a.75.75 0 01-1.5 0v-6.75H4.5a.75.75 0 010-1.5h6.75V4.5a.75.75 0 01.75-.75z" clipRule="evenodd" />
                    </svg>
                    Percakapan baru
                  </button>

                  {/* Divider */}
                  <div className="py-2">
                    <p className="text-xs text-muted-foreground/60 px-2">Riwayat</p>
                  </div>

                  {/* Conversation List */}
                  {conversations.length === 0 ? (
                    <div className="text-center py-8">
                      <p className="text-sm text-muted-foreground">Belum ada percakapan</p>
                    </div>
                  ) : (
                    conversations.map((conv) => (
                      <div
                        key={conv.id}
                        className={`relative group rounded-xl transition-colors ${
                          activeConversationId === conv.id
                            ? "bg-gray-100"
                            : "hover:bg-gray-50"
                        }`}
                      >
                        {editingConversationId === conv.id ? (
                          // Edit mode
                          <div className="px-3 py-2 space-y-2">
                            <input
                              type="text"
                              value={editingTitle}
                              onChange={(e) => setEditingTitle(e.target.value)}
                              placeholder="Judul percakapan"
                              maxLength={50}
                              autoFocus
                              className="w-full px-2 py-1.5 text-sm rounded-lg border border-gray-300 bg-white focus:outline-none focus:ring-2 focus:ring-gray-200"
                              onKeyDown={(e) => {
                                if (e.key === "Enter") saveConversationTitle();
                                if (e.key === "Escape") cancelEditTitle();
                              }}
                            />
                            <div className="flex gap-2">
                              <button
                                onClick={saveConversationTitle}
                                disabled={isSavingTitle}
                                className="flex-1 px-2 py-1 text-xs bg-gray-900 text-white rounded-lg hover:bg-gray-800 disabled:opacity-50"
                              >
                                {isSavingTitle ? "..." : "Simpan"}
                              </button>
                              <button
                                onClick={cancelEditTitle}
                                disabled={isSavingTitle}
                                className="px-2 py-1 text-xs text-gray-600 hover:bg-gray-200 rounded-lg"
                              >
                                Batal
                              </button>
                            </div>
                          </div>
                        ) : (
                          // Normal view
                          <div className="flex items-start">
                            <button
                              onClick={() => switchConversation(conv.id)}
                              className="flex-1 text-left px-4 py-3"
                            >
                              <p className="text-sm font-medium truncate text-foreground">
                                {conv.title || "Percakapan baru"}
                              </p>
                              {conv.lastMessagePreview && (
                                <p className="text-xs text-muted-foreground truncate mt-0.5">
                                  {conv.lastMessagePreview}
                                </p>
                              )}
                              <p className="text-xs text-muted-foreground/60 mt-1">
                                {formatRelativeTime(conv.updatedAt)}
                              </p>
                            </button>
                            
                            {/* Action buttons - show on hover or when active */}
                            <div className={`flex items-center gap-1 pr-2 pt-3 ${
                              activeConversationId === conv.id ? "opacity-100" : "opacity-0 group-hover:opacity-100"
                            } transition-opacity`}>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  startEditTitle(conv);
                                }}
                                className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-200 rounded-md transition-colors"
                                title="Edit judul"
                              >
                                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4">
                                  <path d="M2.695 14.763l-1.262 3.154a.5.5 0 00.65.65l3.155-1.262a4 4 0 001.343-.885L17.5 5.5a2.121 2.121 0 00-3-3L3.58 13.42a4 4 0 00-.885 1.343z" />
                                </svg>
                              </button>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  deleteConversation(conv.id);
                                }}
                                disabled={deletingConversationId === conv.id}
                                className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-md transition-colors disabled:opacity-50"
                                title="Hapus percakapan"
                              >
                                {deletingConversationId === conv.id ? (
                                  <span className="w-4 h-4 block text-center text-xs">...</span>
                                ) : (
                                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4">
                                    <path fillRule="evenodd" d="M8.75 1A2.75 2.75 0 006 3.75v.443c-.795.077-1.584.176-2.365.298a.75.75 0 10.23 1.482l.149-.022.841 10.518A2.75 2.75 0 007.596 19h4.807a2.75 2.75 0 002.742-2.53l.841-10.519.149.023a.75.75 0 00.23-1.482A41.03 41.03 0 0014 4.193V3.75A2.75 2.75 0 0011.25 1h-2.5zM10 4c.84 0 1.673.025 2.5.075V3.75c0-.69-.56-1.25-1.25-1.25h-2.5c-.69 0-1.25.56-1.25 1.25v.325C8.327 4.025 9.16 4 10 4zM8.58 7.72a.75.75 0 00-1.5.06l.3 7.5a.75.75 0 101.5-.06l-.3-7.5zm4.34.06a.75.75 0 10-1.5-.06l-.3 7.5a.75.75 0 101.5.06l.3-7.5z" clipRule="evenodd" />
                                  </svg>
                                )}
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              ) : (
                <div className="p-4 space-y-6">
                  {/* Privacy Setting */}
                  <div className="space-y-3">
                    <h3 className="text-sm font-medium text-foreground">Privasi Data</h3>
                    <div className="space-y-2">
                      <button
                        onClick={() => handleAllowTrainingToggle(false)}
                        disabled={isProfileSaving}
                        className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl border-2 transition-all text-left text-sm disabled:opacity-50 ${
                          allowTrainingSetting === false
                            ? "border-gray-900 bg-gray-50"
                            : "border-gray-200 hover:border-gray-300"
                        }`}
                      >
                        <span>🔐</span>
                        <div>
                          <p className="font-medium">Privat & Terenkripsi</p>
                          <p className="text-xs text-muted-foreground">Data di-enkripsi</p>
                        </div>
                        {allowTrainingSetting === false && (
                          <span className="ml-auto text-gray-900">✓</span>
                        )}
                      </button>
                      <button
                        onClick={() => handleAllowTrainingToggle(true)}
                        disabled={isProfileSaving}
                        className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl border-2 transition-all text-left text-sm disabled:opacity-50 ${
                          allowTrainingSetting === true
                            ? "border-gray-900 bg-gray-50"
                            : "border-gray-200 hover:border-gray-300"
                        }`}
                      >
                        <span>💝</span>
                        <div>
                          <p className="font-medium">Bantu Training AI</p>
                          <p className="text-xs text-muted-foreground">Data bisa dipakai training</p>
                        </div>
                        {allowTrainingSetting === true && (
                          <span className="ml-auto text-gray-900">✓</span>
                        )}
                      </button>
                    </div>
                    <p className="text-xs text-muted-foreground/60">
                      Perubahan berlaku untuk percakapan baru.
                    </p>
                  </div>

                  {/* Profile Section */}
                  <div className="space-y-3">
                    <h3 className="text-sm font-medium text-foreground">Profil</h3>
                    
                    {/* Username */}
                    <div>
                      <label className="text-xs text-muted-foreground mb-1 block">Username</label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={usernameInput}
                          onChange={(e) => setUsernameInput(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))}
                          placeholder="username"
                          maxLength={20}
                          disabled={isProfileSaving}
                          className="flex-1 px-3 py-2 text-sm rounded-lg border border-gray-200 bg-white focus:outline-none focus:ring-2 focus:ring-gray-200 focus:border-gray-400 disabled:opacity-50"
                        />
                        <button
                          onClick={() => updateProfile("username", usernameInput)}
                          disabled={isProfileSaving || usernameInput === profileUsername}
                          className="px-3 py-2 text-sm rounded-lg bg-gray-900 text-white hover:bg-gray-800 disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          Simpan
                        </button>
                      </div>
                    </div>

                    {/* Gender */}
                    <div>
                      <label className="text-xs text-muted-foreground mb-1 block">Gender</label>
                      <select
                        value={profileGender}
                        onChange={(e) => updateProfile("gender", e.target.value)}
                        disabled={isProfileSaving}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-gray-200 bg-white focus:outline-none focus:ring-2 focus:ring-gray-200 focus:border-gray-400 disabled:opacity-50"
                      >
                        {GENDER_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Age Group */}
                    <div>
                      <label className="text-xs text-muted-foreground mb-1 block">Rentang usia</label>
                      <select
                        value={profileAgeGroup}
                        onChange={(e) => updateProfile("ageGroup", e.target.value)}
                        disabled={isProfileSaving}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-gray-200 bg-white focus:outline-none focus:ring-2 focus:ring-gray-200 focus:border-gray-400 disabled:opacity-50"
                      >
                        {AGE_GROUP_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    {profileError && (
                      <p className="text-xs text-red-500">{profileError}</p>
                    )}
                  </div>

                </div>
              )}
            </div>

            {/* Menu Footer */}
            <div className="border-t border-gray-100 p-4">
              {/* Ruang Bersama Link - always visible */}
              <Link
                href="/"
                className="flex items-center gap-3 px-4 py-3 mb-3 rounded-xl hover:bg-gray-50 text-sm text-foreground transition-colors"
                onClick={() => setIsMenuOpen(false)}
              >
                <span>🏠</span>
                Ruang Bersama
              </Link>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center">
                    <span className="text-sm">👤</span>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-foreground truncate max-w-[120px]">
                      {profileUsername || currentUser.email.split("@")[0]}
                    </p>
                  </div>
                </div>
                <button
                  onClick={handleLogout}
                  className="px-3 py-1.5 text-xs text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                >
                  Keluar
                </button>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Header - fixed at top */}
      <header className="flex-shrink-0 flex items-center justify-between h-14 px-4 border-b border-gray-100 bg-white">
        <button
          onClick={() => setIsMenuOpen(true)}
          className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
        >
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5 text-foreground">
            <path fillRule="evenodd" d="M3 6.75A.75.75 0 013.75 6h16.5a.75.75 0 010 1.5H3.75A.75.75 0 013 6.75zM3 12a.75.75 0 01.75-.75h16.5a.75.75 0 010 1.5H3.75A.75.75 0 013 12zm0 5.25a.75.75 0 01.75-.75h16.5a.75.75 0 010 1.5H3.75a.75.75 0 01-.75-.75z" clipRule="evenodd" />
          </svg>
        </button>
        
        <h1 className="text-lg font-semibold text-foreground">feelit</h1>
        
        <button
          onClick={createNewConversation}
          disabled={isInitializing}
          className="p-2 hover:bg-gray-100 rounded-lg transition-colors disabled:opacity-50"
          title="Percakapan baru"
        >
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5 text-foreground">
            <path fillRule="evenodd" d="M12 3.75a.75.75 0 01.75.75v6.75h6.75a.75.75 0 010 1.5h-6.75v6.75a.75.75 0 01-1.5 0v-6.75H4.5a.75.75 0 010-1.5h6.75V4.5a.75.75 0 01.75-.75z" clipRule="evenodd" />
          </svg>
        </button>
      </header>

      {/* Chat Area - scrollable */}
      <div className="flex-1 min-h-0 overflow-y-auto px-3 py-4">
          {isInitializing ? (
            <div className="h-full flex flex-col items-center justify-center">
              <div className="flex gap-1 mb-3">
                <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: "0ms" }}></span>
                <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: "150ms" }}></span>
                <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: "300ms" }}></span>
              </div>
            </div>
          ) : messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center px-2">
              <h2 className="text-2xl font-medium text-foreground mb-2">
                Mau cerita apa hari ini?
              </h2>
              <p className="text-muted-foreground text-sm max-w-sm">
                Tulis aja, gak perlu rapi. Aku di sini buat dengerin.
              </p>
            </div>
          ) : (
            <div className="space-y-4 max-w-3xl mx-auto">
              {messages.map((message) => (
                <div
                  key={message.id}
                  className={`flex ${message.role === "user" ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-[75%] md:max-w-[65%] px-4 py-3 ${
                      message.role === "user"
                        ? "bg-gray-900 text-white rounded-2xl rounded-br-sm"
                        : "bg-gray-100 text-foreground rounded-2xl rounded-bl-sm"
                    }`}
                  >
                    <p className="text-sm leading-relaxed whitespace-pre-wrap">
                      {message.content}
                    </p>
                  </div>
                </div>
              ))}
              
              {isLoading && (
                <div className="flex justify-start">
                  <div className="bg-gray-100 rounded-2xl rounded-bl-sm px-4 py-3">
                    <div className="flex items-center gap-2">
                      <div className="flex gap-1">
                        <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: "0ms" }}></span>
                        <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: "150ms" }}></span>
                        <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: "300ms" }}></span>
                      </div>
                    </div>
                  </div>
                </div>
              )}
              
              <div ref={messagesEndRef} />
            </div>
          )}
      </div>

      {/* Input Area - ChatGPT style floating */}
      <div className="flex-shrink-0 bg-white px-4 pt-2 pb-6">
          <div className="max-w-3xl mx-auto">
            {error && (
              <p className="text-xs text-red-500 bg-red-50 rounded-lg px-3 py-2 mb-3">
                {error}
              </p>
            )}
            
            <form onSubmit={handleSubmit} className="relative flex items-end gap-2 p-2 bg-gray-100 rounded-3xl border border-gray-200 shadow-sm">
              <Textarea
                ref={textareaRef}
                placeholder="Tulis ceritamu..."
                value={input}
                onChange={(e) => {
                  setInput(e.target.value);
                  // Auto-expand textarea
                  const textarea = e.target;
                  textarea.style.height = "auto";
                  textarea.style.height = `${Math.min(textarea.scrollHeight, 150)}px`;
                }}
                onKeyDown={handleKeyDown}
                disabled={isLoading || isInitializing}
                className="flex-1 min-h-[40px] max-h-[150px] resize-none text-sm bg-transparent border-0 ring-0 focus:ring-0 focus-visible:ring-0 focus:outline-none focus-visible:outline-none placeholder:text-gray-400 py-2 px-2 overflow-y-auto"
                rows={1}
                style={{ height: "40px" }}
              />
              <Button
                type="submit"
                size="icon"
                disabled={isLoading || isInitializing || !input.trim()}
                className="h-9 w-9 rounded-full bg-gray-900 hover:bg-gray-800 flex-shrink-0 disabled:bg-gray-300"
              >
                {isLoading ? (
                  <svg className="animate-spin h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                ) : (
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4">
                    <path d="M3.478 2.405a.75.75 0 00-.926.94l2.432 7.905H13.5a.75.75 0 010 1.5H4.984l-2.432 7.905a.75.75 0 00.926.94 60.519 60.519 0 0018.445-8.986.75.75 0 000-1.218A60.517 60.517 0 003.478 2.405z" />
                  </svg>
                )}
              </Button>
            </form>
            
            <p className="text-[10px] text-gray-400 text-center mt-2">
              AI bisa keliru. Ini bukan pengganti konsultasi profesional.
            </p>
          </div>
      </div>
    </div>
  );
}
