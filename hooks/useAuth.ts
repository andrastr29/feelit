"use client";

import { useState, useEffect, useCallback } from "react";

// Key untuk localStorage
const USER_STORAGE_KEY = "feelit:user";

// Tipe untuk user dari localStorage
export interface CurrentUser {
  id: string;
  email: string;
}

// Tipe untuk profile data
export interface UserProfile {
  gender: string | null;
  ageGroup: string | null;
  username: string | null;
  allowTraining: boolean | null; // null = belum pilih, true/false = sudah pilih
}

interface UseAuthReturn {
  currentUser: CurrentUser | null;
  isCheckingAuth: boolean;
  profile: UserProfile | null;
  isLoadingProfile: boolean;
  logout: () => void;
  refreshProfile: () => Promise<void>;
}

/**
 * Hook untuk mengelola autentikasi user
 * Cek localStorage untuk data user dan fetch profile jika perlu
 */
export function useAuth(fetchProfile = false): UseAuthReturn {
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isLoadingProfile, setIsLoadingProfile] = useState(false);

  // Fetch profile dari API
  const fetchUserProfile = useCallback(async (userId: string) => {
    setIsLoadingProfile(true);
    try {
      const response = await fetch(`/api/user/profile?userId=${userId}`);
      if (response.ok) {
        const data = await response.json();
        setProfile({
          gender: data.gender || null,
          ageGroup: data.ageGroup || null,
          username: data.username || null,
          allowTraining: data.allowTraining ?? null, // null jika belum pilih
        });
      }
    } catch (err) {
      console.error("Fetch profile error:", err);
    } finally {
      setIsLoadingProfile(false);
    }
  }, []);

  // Refresh profile (untuk dipanggil setelah update)
  const refreshProfile = useCallback(async () => {
    if (currentUser) {
      await fetchUserProfile(currentUser.id);
    }
  }, [currentUser, fetchUserProfile]);

  // Cek user dari localStorage saat mount
  useEffect(() => {
    const checkAuth = async () => {
      try {
        const stored = localStorage.getItem(USER_STORAGE_KEY);
        if (stored) {
          const user = JSON.parse(stored) as CurrentUser;
          if (user.id && user.email) {
            setCurrentUser(user);
            // Fetch profile jika diminta
            if (fetchProfile) {
              await fetchUserProfile(user.id);
            }
          }
        }
      } catch {
        // Ignore parsing errors
        localStorage.removeItem(USER_STORAGE_KEY);
      } finally {
        setIsCheckingAuth(false);
      }
    };

    checkAuth();
  }, [fetchProfile, fetchUserProfile]);

  // Handler logout
  const logout = useCallback(() => {
    localStorage.removeItem(USER_STORAGE_KEY);
    setCurrentUser(null);
    setProfile(null);
  }, []);

  return {
    currentUser,
    isCheckingAuth,
    profile,
    isLoadingProfile,
    logout,
    refreshProfile,
  };
}
