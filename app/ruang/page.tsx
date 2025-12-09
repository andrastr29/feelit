"use client";

import { useState, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Card, CardContent } from "@/components/ui/card";
import { formatRelativeTime } from "@/lib/utils";
import Link from "next/link";
import { useAuth } from "@/hooks/useAuth";

interface Comment {
  id: string;
  content: string;
  createdAt: string;
  isOwner?: boolean;
}

interface Post {
  id: string;
  content: string;
  createdAt: string;
  updatedAt?: string;
  likeCount: number;
  commentCount: number;
  commentsEnabled: boolean;
  isAnonymous?: boolean;
  likedByCurrentUser: boolean;
  displayName: string;
  isOwner?: boolean;
  comments?: Comment[];
}

export default function RuangBersamaPage() {
  // Auth hook dengan fetch profile
  const { currentUser, isCheckingAuth, profile, logout, refreshProfile } = useAuth(true);
  
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [postContent, setPostContent] = useState("");
  const [commentsEnabled, setCommentsEnabled] = useState(true);
  const [isAnonymous, setIsAnonymous] = useState(true);
  const [posting, setPosting] = useState(false);
  const [postError, setPostError] = useState<string | null>(null);
  const [expandedComments, setExpandedComments] = useState<Set<string>>(new Set());
  const [commentInputs, setCommentInputs] = useState<Record<string, string>>({});
  const [commentingPost, setCommentingPost] = useState<string | null>(null);
  const [deletingPost, setDeletingPost] = useState<string | null>(null);
  const [deletingComment, setDeletingComment] = useState<string | null>(null);
  
  // Edit post states
  const [editingPostId, setEditingPostId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState("");
  const [editCommentsEnabled, setEditCommentsEnabled] = useState(true);
  const [editIsAnonymous, setEditIsAnonymous] = useState(true);
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  // View mode: "all" = semua cerita, "mine" = postinganmu
  const [viewMode, setViewMode] = useState<"all" | "mine">("all");

  // Mobile hamburger menu state
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuSection, setMenuSection] = useState<"nav" | "settings">("nav");
  
  // Profile editing states
  const [profileGender, setProfileGender] = useState<string>("");
  const [profileAgeGroup, setProfileAgeGroup] = useState<string>("");
  const [usernameInput, setUsernameInput] = useState<string>("");
  const [isProfileSaving, setIsProfileSaving] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);

  // Derived username dari profile
  const userUsername = profile?.username || null;

  // Fetch posts - userId opsional (untuk guest viewing)
  const fetchPosts = useCallback(async (userId?: string) => {
    try {
      const url = userId ? `/api/posts?userId=${userId}` : "/api/posts";
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        setPosts(data.posts || []);
      }
    } catch (error) {
      console.error("Failed to fetch posts:", error);
    } finally {
      setLoading(false);
    }
  }, []);

  // Fetch posts segera setelah auth check selesai
  useEffect(() => {
    if (!isCheckingAuth) {
      // Fetch posts dengan atau tanpa userId
      fetchPosts(currentUser?.id);
      
      // Sync profile ke local state kalau sudah ada
      if (profile) {
        setProfileGender(profile.gender || "");
        setProfileAgeGroup(profile.ageGroup || "");
        setUsernameInput(profile.username || "");
      }
    }
  }, [fetchPosts, isCheckingAuth, currentUser, profile]);

  // Submit new post
  const handleSubmitPost = async () => {
    if (!postContent.trim() || posting || !currentUser) return;
    
    setPosting(true);
    setPostError(null);
    
    try {
      const res = await fetch("/api/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          userId: currentUser.id,
          content: postContent,
          commentsEnabled,
          isAnonymous
        }),
      });
      
      if (res.ok) {
        setPostContent("");
        setCommentsEnabled(true);
        setIsAnonymous(true);
        fetchPosts(currentUser.id);
      } else {
        const errorData = await res.json();
        setPostError(errorData.error || "Gagal mengirim. Coba lagi ya.");
        if (errorData.error?.includes("username")) {
          setIsAnonymous(true);
        }
      }
    } catch (error) {
      console.error("Failed to create post:", error);
      setPostError("Gagal mengirim. Coba lagi ya.");
    } finally {
      setPosting(false);
    }
  };

  // Toggle like
  const handleLike = async (postId: string, currentlyLiked: boolean) => {
    if (!currentUser) return;
    
    try {
      const res = await fetch(`/api/posts/${postId}/likes`, {
        method: currentlyLiked ? "DELETE" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: currentUser.id }),
      });
      
      if (res.ok) {
        const data = await res.json();
        setPosts(posts.map(post => {
          if (post.id === postId) {
            return {
              ...post,
              likedByCurrentUser: data.liked,
              likeCount: data.likeCount
            };
          }
          return post;
        }));
      }
    } catch (error) {
      console.error("Failed to toggle like:", error);
    }
  };

  // Fetch comments for a post
  const fetchComments = async (postId: string) => {
    try {
      const url = currentUser 
        ? `/api/posts/${postId}/comments?userId=${currentUser.id}` 
        : `/api/posts/${postId}/comments`;
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        setPosts(posts.map(post => {
          if (post.id === postId) {
            return { ...post, comments: data.comments || [] };
          }
          return post;
        }));
      }
    } catch (error) {
      console.error("Failed to fetch comments:", error);
    }
  };

  // Toggle comments visibility
  const toggleComments = async (postId: string) => {
    const newExpanded = new Set(expandedComments);
    if (newExpanded.has(postId)) {
      newExpanded.delete(postId);
    } else {
      newExpanded.add(postId);
      const post = posts.find(p => p.id === postId);
      if (post && !post.comments) {
        await fetchComments(postId);
      }
    }
    setExpandedComments(newExpanded);
  };

  // Submit comment
  const handleSubmitComment = async (postId: string) => {
    const content = commentInputs[postId]?.trim();
    if (!content || commentingPost || !currentUser) return;
    
    setCommentingPost(postId);
    try {
      const res = await fetch(`/api/posts/${postId}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: currentUser.id, content }),
      });
      
      if (res.ok) {
        setCommentInputs({ ...commentInputs, [postId]: "" });
        await fetchComments(postId);
        setPosts(posts.map(post => {
          if (post.id === postId) {
            return { ...post, commentCount: post.commentCount + 1 };
          }
          return post;
        }));
      } else if (res.status === 403) {
        alert("Komentar dinonaktifkan untuk postingan ini");
      }
    } catch (error) {
      console.error("Failed to submit comment:", error);
    } finally {
      setCommentingPost(null);
    }
  };

  // Delete post
  const handleDeletePost = async (postId: string) => {
    if (!currentUser || deletingPost) return;
    
    const confirmed = window.confirm("Yakin ingin menghapus postingan ini?");
    if (!confirmed) return;
    
    setDeletingPost(postId);
    try {
      const res = await fetch(`/api/posts/${postId}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: currentUser.id }),
      });
      
      if (res.ok) {
        setPosts(posts.filter(post => post.id !== postId));
      } else if (res.status === 403) {
        alert("Kamu tidak bisa menghapus postingan ini.");
      } else {
        alert("Gagal menghapus postingan. Coba lagi nanti.");
      }
    } catch (error) {
      console.error("Failed to delete post:", error);
      alert("Gagal menghapus postingan. Coba lagi nanti.");
    } finally {
      setDeletingPost(null);
    }
  };

  // Delete comment
  const handleDeleteComment = async (postId: string, commentId: string) => {
    if (!currentUser || deletingComment) return;
    
    const confirmed = window.confirm("Yakin ingin menghapus komentar ini?");
    if (!confirmed) return;
    
    setDeletingComment(commentId);
    try {
      const res = await fetch(`/api/posts/${postId}/comments/${commentId}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: currentUser.id }),
      });
      
      if (res.ok) {
        const data = await res.json();
        setPosts(posts.map(post => {
          if (post.id === postId) {
            return {
              ...post,
              commentCount: data.commentCount,
              comments: post.comments?.filter(c => c.id !== commentId),
            };
          }
          return post;
        }));
      } else if (res.status === 403) {
        alert("Kamu tidak bisa menghapus komentar ini.");
      } else {
        alert("Gagal menghapus komentar. Coba lagi nanti.");
      }
    } catch (error) {
      console.error("Failed to delete comment:", error);
      alert("Gagal menghapus komentar. Coba lagi nanti.");
    } finally {
      setDeletingComment(null);
    }
  };

  // Start editing a post
  const startEditPost = (post: Post) => {
    setEditingPostId(post.id);
    setEditContent(post.content);
    setEditCommentsEnabled(post.commentsEnabled);
    setEditIsAnonymous(post.isAnonymous ?? true);
    setEditError(null);
  };

  // Cancel editing
  const cancelEditPost = () => {
    setEditingPostId(null);
    setEditContent("");
    setEditCommentsEnabled(true);
    setEditIsAnonymous(true);
    setEditError(null);
  };

  // Save edited post
  const handleSaveEdit = async () => {
    if (!currentUser || !editingPostId || isSavingEdit) return;
    
    const trimmedContent = editContent.trim();
    if (!trimmedContent) {
      setEditError("Konten tidak boleh kosong.");
      return;
    }
    if (trimmedContent.length > 500) {
      setEditError("Konten terlalu panjang. Maksimal 500 karakter.");
      return;
    }

    setIsSavingEdit(true);
    setEditError(null);

    try {
      const res = await fetch(`/api/posts/${editingPostId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: currentUser.id,
          content: trimmedContent,
          commentsEnabled: editCommentsEnabled,
          isAnonymous: editIsAnonymous,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        setPosts(posts.map(post => {
          if (post.id === editingPostId) {
            return {
              ...post,
              content: data.post.content,
              commentsEnabled: data.post.commentsEnabled,
              isAnonymous: data.post.isAnonymous,
              displayName: data.post.displayName,
              updatedAt: data.post.updatedAt,
            };
          }
          return post;
        }));
        cancelEditPost();
      } else if (res.status === 400) {
        const errorData = await res.json();
        if (errorData.error?.includes("username")) {
          setEditError("Untuk menampilkan username di post ini, atur username dulu di profil. Untuk sekarang kamu bisa simpan sebagai Anonim.");
        } else {
          setEditError(errorData.error || "Gagal menyimpan. Coba lagi ya.");
        }
      } else if (res.status === 403) {
        setEditError("Kamu tidak bisa mengedit post ini.");
      } else {
        setEditError("Gagal menyimpan. Coba lagi nanti.");
      }
    } catch (error) {
      console.error("Failed to save edit:", error);
      setEditError("Gagal menyimpan. Coba lagi nanti.");
    } finally {
      setIsSavingEdit(false);
    }
  };

  // Check if post was edited
  const wasEdited = (post: Post): boolean => {
    if (!post.updatedAt) return false;
    const created = new Date(post.createdAt).getTime();
    const updated = new Date(post.updatedAt).getTime();
    return (updated - created) > 5000;
  };

  // Update profile handler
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

      // Refresh profile dari hook
      await refreshProfile();
    } catch (err) {
      console.error("Update profile error:", err);
      setProfileError(err instanceof Error ? err.message : "Gagal menyimpan. Coba lagi ya.");
      // Revert on error
      if (profile) {
        setProfileGender(profile.gender || "");
        setProfileAgeGroup(profile.ageGroup || "");
        setUsernameInput(profile.username || "");
      }
    } finally {
      setIsProfileSaving(false);
    }
  };

  // Profile options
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

  // Loading state saat cek auth
  if (isCheckingAuth) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="flex gap-1 justify-center mb-3">
            <span className="w-2 h-2 bg-violet-400 rounded-full animate-bounce" style={{ animationDelay: "0ms" }}></span>
            <span className="w-2 h-2 bg-violet-400 rounded-full animate-bounce" style={{ animationDelay: "150ms" }}></span>
            <span className="w-2 h-2 bg-violet-400 rounded-full animate-bounce" style={{ animationDelay: "300ms" }}></span>
          </div>
          <p className="text-muted-foreground text-sm">Memuat...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-gray-50/30">
      {/* Mobile Header with Hamburger Menu */}
      <header className="sticky top-0 z-50 bg-white/90 backdrop-blur-md border-b border-gray-100">
        <div className="flex items-center justify-between px-4 py-3">
          {/* Hamburger Menu Button */}
          <button
            onClick={() => setMenuOpen(true)}
            className="p-2 -ml-2 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-colors"
            aria-label="Menu"
          >
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6">
              <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5" />
            </svg>
          </button>

          {/* App Title */}
          <Link href="/" className="text-center hover:opacity-80 transition-opacity">
            <h1 className="text-lg font-bold text-foreground">feelit</h1>
            <p className="text-[10px] text-muted-foreground/70">ruang bersama</p>
          </Link>

          {/* Placeholder for symmetry */}
          <div className="w-10 h-10"></div>
        </div>
      </header>

      {/* Slide-out Menu Overlay */}
      {menuOpen && (
        <div 
          className="fixed inset-0 z-[60] bg-black/50 transition-opacity"
          onClick={() => setMenuOpen(false)}
        />
      )}

      {/* Slide-out Sidebar Menu */}
      <div className={`fixed top-0 left-0 z-[70] h-full w-72 bg-white shadow-xl transform transition-transform duration-300 ease-in-out ${menuOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="flex flex-col h-full">
          {/* Menu Header */}
          <div className="flex items-center justify-between p-4 border-b border-gray-100">
            <h2 className="text-lg font-bold text-foreground">feelit</h2>
            <button
              onClick={() => setMenuOpen(false)}
              className="p-2 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-colors"
              aria-label="Tutup menu"
            >
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          {/* Menu Tabs - Only show tabs if logged in */}
          {currentUser && (
            <div className="flex border-b border-gray-100">
              <button
                onClick={() => setMenuSection("nav")}
                className={`flex-1 py-3 text-sm font-medium transition-colors ${
                  menuSection === "nav"
                    ? "text-gray-900 border-b-2 border-gray-900"
                    : "text-gray-500 hover:text-gray-700"
                }`}
              >
                🧭 Navigasi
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
          )}

          {/* Menu Content */}
          <div className="flex-1 overflow-y-auto">
            {menuSection === "nav" || !currentUser ? (
              <nav className="p-4 space-y-2">
                <Link 
                  href="/"
                  className="flex items-center px-3 py-2 text-gray-600 hover:bg-gray-50 rounded-lg transition-colors text-sm"
                  onClick={() => setMenuOpen(false)}
                >
                  🏠 Beranda
                </Link>
                
                <div className="px-3 py-2 bg-gray-100 text-gray-900 rounded-lg font-medium text-sm">
                  💬 Ruang Bersama
                </div>
                
                <Link 
                  href="/curhat"
                  className="flex items-center px-3 py-2 text-gray-600 hover:bg-gray-50 rounded-lg transition-colors text-sm"
                  onClick={() => setMenuOpen(false)}
                >
                  🤖 Curhat AI
                </Link>

                {currentUser && (
                  <>
                    <div className="border-t border-gray-100 my-3"></div>
                    <div className="px-3 py-2 text-xs text-gray-400">
                      {currentUser.email}
                    </div>
                  </>
                )}
              </nav>
            ) : (
              <div className="p-4 space-y-6">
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
                        disabled={isProfileSaving || usernameInput === (profile?.username || "")}
                        className="px-3 py-2 text-sm rounded-lg bg-gray-900 text-white hover:bg-gray-800 disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        Simpan
                      </button>
                    </div>
                    <p className="text-xs text-muted-foreground/60 mt-1">
                      Username dipakai kalau kamu posting non-anonim.
                    </p>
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
                    <p className="text-xs text-muted-foreground/60 mt-1">
                      Dipakai buat menyesuaikan gaya bahasa AI saat kamu curhat.
                    </p>
                  </div>

                  {profileError && (
                    <p className="text-xs text-red-500">{profileError}</p>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Menu Footer */}
          <div className="p-4 border-t border-gray-100 space-y-2">
            {currentUser ? (
              <button
                onClick={() => {
                  logout();
                  setMenuOpen(false);
                }}
                className="w-full px-3 py-2 text-left text-sm text-red-500 hover:bg-red-50 rounded-lg transition-colors"
              >
                🚪 Keluar
              </button>
            ) : (
              <>
                <Link
                  href="/login"
                  className="block w-full px-3 py-2 text-center text-sm bg-gray-900 text-white rounded-lg hover:bg-gray-800 transition-colors"
                  onClick={() => setMenuOpen(false)}
                >
                  Masuk
                </Link>
                <Link
                  href="/register"
                  className="block w-full px-3 py-2 text-center text-sm text-gray-600 hover:bg-gray-50 rounded-lg transition-colors"
                  onClick={() => setMenuOpen(false)}
                >
                  Daftar
                </Link>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Subtitle / Description */}
      <div className="bg-white border-b border-gray-100">
        <div className="max-w-2xl mx-auto px-4 py-3 text-center">
          <p className="text-xs text-muted-foreground/70 leading-relaxed max-w-md mx-auto">
            Di sini kamu bisa berbagi potongan cerita. Pilih anonim atau tampilkan username-mu. Diharapkan saling merespons dengan lembut.
          </p>
        </div>
      </div>

      <main className="flex-1 max-w-2xl mx-auto w-full px-4 py-6 space-y-6">
        {/* New Post Form */}
        <Card className="bg-white border border-gray-200 rounded-2xl shadow-md">
          <CardContent className="p-4 md:p-5 space-y-4">
            {currentUser ? (
              <>
                <Textarea
                  placeholder="Mau cerita apa hari ini? Tulis aja..."
                  value={postContent}
                  onChange={(e) => setPostContent(e.target.value)}
                  className="min-h-24 bg-gray-50 border-gray-200 text-foreground placeholder:text-muted-foreground/60 resize-none focus:ring-gray-200 focus:border-gray-400"
                  maxLength={500}
                />
                
                {postError && (
                  <p className="text-xs text-red-500 bg-red-50 px-3 py-2 rounded-lg">{postError}</p>
                )}

                <div className="flex flex-col gap-3">
                  <div className="flex items-center gap-4">
                    <label className="flex items-center gap-2 text-sm text-muted-foreground cursor-pointer">
                      <Checkbox
                        checked={commentsEnabled}
                        onCheckedChange={(checked) => setCommentsEnabled(checked === true)}
                        className="border-gray-300 data-[state=checked]:bg-gray-900 data-[state=checked]:border-gray-900"
                      />
                      Izinkan komentar
                    </label>
                    
                    <label className="flex items-center gap-2 text-sm text-muted-foreground cursor-pointer">
                      <Checkbox
                        checked={isAnonymous}
                        onCheckedChange={(checked) => {
                          const newValue = checked === true;
                          setIsAnonymous(newValue);
                          if (!newValue && !userUsername) {
                            setPostError("Untuk tampil pakai nama, atur username dulu di Pengaturan.");
                          } else {
                            setPostError(null);
                          }
                        }}
                        className="border-gray-300 data-[state=checked]:bg-gray-900 data-[state=checked]:border-gray-900"
                      />
                      Kirim sebagai Anonim
                    </label>
                  </div>
                  
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-muted-foreground/60">
                      Tampil sebagai: <span className="font-medium">{isAnonymous ? "Anonim" : (userUsername || "Anonim")}</span>
                      {" · "}{postContent.length}/500
                    </span>
                    <Button
                      onClick={handleSubmitPost}
                      disabled={!postContent.trim() || posting || (!isAnonymous && !userUsername)}
                    >
                      {posting ? "Mengirim..." : "Bagikan"}
                    </Button>
                  </div>
                </div>
              </>
            ) : (
              <div className="text-center py-4">
                <p className="text-muted-foreground mb-3">Masuk dulu untuk berbagi cerita</p>
                <Link href="/login">
                  <Button>Masuk</Button>
                </Link>
              </div>
            )}
          </CardContent>
        </Card>

        {/* View Mode Tabs - Only show if logged in */}
        {currentUser && (
          <div className="space-y-2">
            <p className="text-xs text-muted-foreground/60 text-center">
              Kamu bisa lihat semua cerita atau hanya postinganmu sendiri.
            </p>
            <div className="flex justify-center">
              <div className="inline-flex rounded-lg border border-gray-200 bg-gray-50 p-1">
                <button
                  onClick={() => setViewMode("all")}
                  className={`px-4 py-1.5 text-sm font-medium rounded-md transition-colors ${
                    viewMode === "all"
                      ? "bg-white text-gray-900 shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Semua cerita
                </button>
                <button
                  onClick={() => setViewMode("mine")}
                  className={`px-4 py-1.5 text-sm font-medium rounded-md transition-colors ${
                    viewMode === "mine"
                      ? "bg-white text-gray-900 shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Postinganmu
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Posts Feed */}
        {loading ? (
          <div className="text-center py-8">
            <div className="flex gap-1 justify-center mb-3">
              <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: "0ms" }}></span>
              <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: "150ms" }}></span>
              <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: "300ms" }}></span>
            </div>
            <p className="text-muted-foreground text-sm">Memuat cerita...</p>
          </div>
        ) : (() => {
          const visiblePosts = viewMode === "all" 
            ? posts 
            : posts.filter((post) => post.isOwner);
          
          if (posts.length === 0) {
            return (
              <div className="text-center py-8">
                <div className="text-4xl mb-3">💭</div>
                <p className="text-muted-foreground">Belum ada cerita.</p>
                <p className="text-muted-foreground/60 text-sm mt-1">Jadilah yang pertama berbagi perasaanmu.</p>
              </div>
            );
          }
          
          if (visiblePosts.length === 0 && viewMode === "mine") {
            return (
              <div className="text-center py-8">
                <div className="text-4xl mb-3">📝</div>
                <p className="text-muted-foreground">Belum ada postinganmu di ruang bersama.</p>
                <p className="text-muted-foreground/60 text-sm mt-1">Coba bagikan satu cerita dulu :)</p>
              </div>
            );
          }
          
          return (
            <div className="space-y-4">
              {visiblePosts.map((post) => (
              <Card key={post.id} className="bg-white border border-gray-200 rounded-2xl shadow-md">
                <CardContent className="p-4 md:p-5 space-y-3">
                  {/* Post Header */}
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className={`text-sm font-medium ${post.displayName === "Anonim" ? "text-muted-foreground" : "text-gray-900"}`}>
                        {post.displayName === "Anonim" ? "Anonim" : `@${post.displayName}`}
                      </span>
                      {wasEdited(post) && (
                        <span className="text-xs text-muted-foreground/50">· sudah diedit</span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-muted-foreground/60">
                        {formatRelativeTime(post.createdAt)}
                      </span>
                      {post.isOwner && editingPostId !== post.id && (
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => startEditPost(post)}
                            className="text-xs text-muted-foreground hover:text-gray-900 transition-colors"
                            title="Edit postingan"
                          >
                            ✏️
                          </button>
                          <button
                            onClick={() => handleDeletePost(post.id)}
                            disabled={deletingPost === post.id}
                            className="text-xs text-red-400 hover:text-red-600 transition-colors disabled:opacity-50"
                            title="Hapus postingan"
                          >
                            {deletingPost === post.id ? "..." : "🗑️"}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                  
                  {/* Post Content - Normal View or Edit Mode */}
                  {editingPostId === post.id ? (
                    <div className="space-y-3">
                      <Textarea
                        value={editContent}
                        onChange={(e) => setEditContent(e.target.value)}
                        className="min-h-24 bg-gray-50 border-gray-200 text-foreground placeholder:text-muted-foreground/60 resize-none focus:ring-gray-200 focus:border-gray-400"
                        maxLength={500}
                      />
                      
                      {editError && (
                        <p className="text-xs text-red-500 bg-red-50 px-3 py-2 rounded-lg">{editError}</p>
                      )}
                      
                      <div className="flex items-center gap-4">
                        <label className="flex items-center gap-2 text-sm text-muted-foreground cursor-pointer">
                          <Checkbox
                            checked={editCommentsEnabled}
                            onCheckedChange={(checked) => setEditCommentsEnabled(checked === true)}
                            className="border-gray-300 data-[state=checked]:bg-gray-900 data-[state=checked]:border-gray-900"
                          />
                          Izinkan komentar
                        </label>
                        
                        <label className="flex items-center gap-2 text-sm text-muted-foreground cursor-pointer">
                          <Checkbox
                            checked={editIsAnonymous}
                            onCheckedChange={(checked) => {
                              const newValue = checked === true;
                              setEditIsAnonymous(newValue);
                              if (!newValue && !userUsername) {
                                setEditError("Untuk tampil pakai nama, atur username dulu di Profil.");
                              } else {
                                setEditError(null);
                              }
                            }}
                            className="border-gray-300 data-[state=checked]:bg-gray-900 data-[state=checked]:border-gray-900"
                          />
                          Kirim sebagai Anonim
                        </label>
                      </div>
                      
                      <div className="flex flex-col gap-2">
                        <span className="text-xs text-muted-foreground/60">
                          Tampil sebagai: <span className="font-medium">{editIsAnonymous ? "Anonim" : (userUsername || "Anonim")}</span>
                          {" · "}{editContent.length}/500
                        </span>
                        <p className="text-xs text-muted-foreground/50">
                          Perubahan ini hanya mempengaruhi bagaimana post ini tampil ke depan.
                        </p>
                        <div className="flex items-center gap-2">
                          <Button
                            onClick={handleSaveEdit}
                            disabled={!editContent.trim() || isSavingEdit || (!editIsAnonymous && !userUsername)}
                            size="sm"
                          >
                            {isSavingEdit ? "Menyimpan..." : "Simpan perubahan"}
                          </Button>
                          <Button
                            onClick={cancelEditPost}
                            variant="outline"
                            size="sm"
                            disabled={isSavingEdit}
                          >
                            Batal
                          </Button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <p className="text-foreground whitespace-pre-wrap leading-relaxed">{post.content}</p>
                  )}
                  
                  {/* Post Actions - Hide during edit mode */}
                  {editingPostId !== post.id && (
                    <div className="flex items-center gap-4 pt-3 border-t border-gray-100">
                      <button
                        onClick={() => currentUser && handleLike(post.id, post.likedByCurrentUser)}
                        disabled={!currentUser}
                        className={`flex items-center gap-1 text-sm transition-colors ${
                          !currentUser 
                            ? "text-muted-foreground/40 cursor-not-allowed"
                            : post.likedByCurrentUser
                              ? "text-red-500 hover:text-red-400"
                              : "text-muted-foreground hover:text-red-500"
                        }`}
                        title={!currentUser ? "Masuk untuk like" : undefined}
                      >
                        {post.likedByCurrentUser ? "❤️" : "🤍"} {post.likeCount}
                      </button>
                      
                      {post.commentsEnabled ? (
                        <button
                          onClick={() => toggleComments(post.id)}
                          className="flex items-center gap-1 text-sm text-muted-foreground hover:text-gray-900 transition-colors"
                        >
                          💬 {post.commentCount}
                        </button>
                      ) : (
                        <span className="flex items-center gap-1 text-sm text-muted-foreground/50">
                          🚫 Komentar dinonaktifkan
                        </span>
                      )}
                    </div>
                  )}
                  
                  {/* Comments Section - Hide during edit mode */}
                  {editingPostId !== post.id && expandedComments.has(post.id) && post.commentsEnabled && (
                    <div className="mt-4 pt-4 border-t border-gray-100 space-y-3">
                      {currentUser ? (
                        <div className="flex gap-2">
                          <input
                            type="text"
                            placeholder="Tulis respons dengan lembut..."
                            value={commentInputs[post.id] || ""}
                            onChange={(e) => setCommentInputs({
                              ...commentInputs,
                              [post.id]: e.target.value
                            })}
                            maxLength={280}
                            className="flex-1 px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:ring-2 focus:ring-gray-200 focus:border-gray-400"
                            onKeyDown={(e) => {
                              if (e.key === "Enter") handleSubmitComment(post.id);
                            }}
                          />
                          <Button
                            onClick={() => handleSubmitComment(post.id)}
                            disabled={!commentInputs[post.id]?.trim() || commentingPost === post.id}
                            size="sm"
                          >
                            {commentingPost === post.id ? "..." : "Kirim"}
                          </Button>
                        </div>
                      ) : (
                        <p className="text-sm text-muted-foreground/60 text-center py-2">
                          <Link href="/login" className="text-gray-900 hover:underline">Masuk</Link> untuk memberi komentar
                        </p>
                      )}
                      
                      {post.comments && post.comments.length > 0 ? (
                        <div className="space-y-2">
                          {post.comments.map((comment) => (
                            <div
                              key={comment.id}
                              className="px-3 py-2 bg-gray-50 rounded-lg"
                            >
                              <div className="flex items-center justify-between mb-1">
                                <span className="text-xs text-muted-foreground font-medium">Anonim</span>
                                <div className="flex items-center gap-2">
                                  <span className="text-xs text-muted-foreground/60">
                                    {formatRelativeTime(comment.createdAt)}
                                  </span>
                                  {comment.isOwner && (
                                    <button
                                      onClick={() => handleDeleteComment(post.id, comment.id)}
                                      disabled={deletingComment === comment.id}
                                      className="text-xs text-red-400 hover:text-red-600 transition-colors disabled:opacity-50"
                                      title="Hapus komentar"
                                    >
                                      {deletingComment === comment.id ? "..." : "🗑️"}
                                    </button>
                                  )}
                                </div>
                              </div>
                              <p className="text-sm text-foreground/80">{comment.content}</p>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-sm text-muted-foreground/60 text-center py-2">
                          Belum ada komentar. Jadilah yang pertama merespons.
                        </p>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
          );
        })()}
      </main>

      {/* Footer */}
      <footer className="text-center py-4 px-4">
        <p className="text-xs text-muted-foreground/60 leading-relaxed max-w-md mx-auto">
          feelit bukan layanan darurat atau pengganti bantuan profesional.
          Butuh dukungan lebih? Hubungi orang terdekat atau layanan bantuan.
        </p>
      </footer>
      
      {/* Floating Chat Button - quick access ke AI chat */}
      {currentUser && (
        <Link
          href="/curhat"
          className="fixed bottom-6 right-6 z-50 flex items-center gap-2 px-4 py-3 bg-gray-900 text-white rounded-full shadow-lg hover:bg-gray-800 hover:shadow-xl transition-all duration-200 hover:scale-105"
          title="Curhat ke AI"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="currentColor"
            className="w-5 h-5"
          >
            <path
              fillRule="evenodd"
              d="M4.848 2.771A49.144 49.144 0 0112 2.25c2.43 0 4.817.178 7.152.52 1.978.292 3.348 2.024 3.348 3.97v6.02c0 1.946-1.37 3.678-3.348 3.97a48.901 48.901 0 01-3.476.383.39.39 0 00-.297.17l-2.755 4.133a.75.75 0 01-1.248 0l-2.755-4.133a.39.39 0 00-.297-.17 48.9 48.9 0 01-3.476-.384c-1.978-.29-3.348-2.024-3.348-3.97V6.741c0-1.946 1.37-3.68 3.348-3.97z"
              clipRule="evenodd"
            />
          </svg>
          <span className="text-sm font-medium hidden sm:inline">Curhat</span>
        </Link>
      )}
    </div>
  );
}
