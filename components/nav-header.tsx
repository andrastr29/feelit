"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import type { CurrentUser } from "@/hooks/useAuth";

interface NavHeaderProps {
  currentUser: CurrentUser | null;
  onLogout: () => void;
  onProfileClick?: () => void;
  showProfileLink?: boolean;
}

/**
 * Shared navigation header component
 * Tampilkan di semua halaman untuk navigasi konsisten
 */
export function NavHeader({
  currentUser,
  onLogout,
  onProfileClick,
  showProfileLink = true,
}: NavHeaderProps) {
  const pathname = usePathname();

  const isActive = (path: string) => pathname === path;

  return (
    <header className="sticky top-0 z-50 bg-white/80 backdrop-blur-sm border-b border-gray-100">
      <div className="max-w-2xl mx-auto px-4 py-3">
        {/* Logo & Tagline */}
        <div className="text-center mb-2">
          <Link href="/" className="inline-block hover:opacity-80 transition-opacity">
            <Image
              src="/logo.png"
              alt="feelit"
              width={120}
              height={40}
              className="h-10 w-auto"
              priority
            />
          </Link>
          <p className="text-xs text-muted-foreground/70">
            ruang curhat anonim
          </p>
        </div>

        {/* Navigation */}
        <nav className="flex items-center justify-center gap-1 text-sm">
          {currentUser ? (
            <>
              {/* Main navigation links */}
              <Link
                href="/"
                className={cn(
                  "px-3 py-1.5 rounded-lg transition-colors",
                  isActive("/")
                    ? "bg-violet-100 text-violet-700 font-medium"
                    : "text-muted-foreground hover:text-foreground hover:bg-gray-50"
                )}
              >
                🏠 Ruang Bersama
              </Link>
              
              <Link
                href="/curhat"
                className={cn(
                  "px-3 py-1.5 rounded-lg transition-colors",
                  isActive("/curhat")
                    ? "bg-violet-100 text-violet-700 font-medium"
                    : "text-muted-foreground hover:text-foreground hover:bg-gray-50"
                )}
              >
                💬 Curhat AI
              </Link>

              <span className="text-muted-foreground/30 px-1">•</span>

              {/* User info & actions */}
              <span className="text-xs text-muted-foreground truncate max-w-[120px]">
                {currentUser.email}
              </span>

              {showProfileLink && onProfileClick && (
                <>
                  <span className="text-muted-foreground/30">•</span>
                  <button
                    onClick={onProfileClick}
                    className="text-xs text-violet-600 hover:underline"
                  >
                    Profil
                  </button>
                </>
              )}

              <span className="text-muted-foreground/30">•</span>
              <button
                onClick={onLogout}
                className="text-xs text-violet-600 hover:underline"
              >
                Keluar
              </button>
            </>
          ) : (
            <>
              <Link
                href="/"
                className={cn(
                  "px-3 py-1.5 rounded-lg transition-colors",
                  isActive("/")
                    ? "bg-violet-100 text-violet-700 font-medium"
                    : "text-muted-foreground hover:text-foreground hover:bg-gray-50"
                )}
              >
                🏠 Ruang Bersama
              </Link>

              <span className="text-muted-foreground/30 px-1">•</span>

              <Link
                href="/login"
                className="text-xs text-violet-600 hover:underline"
              >
                Masuk
              </Link>
              <span className="text-muted-foreground/30">•</span>
              <Link
                href="/register"
                className="text-xs text-muted-foreground hover:text-foreground"
              >
                Daftar
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}

/**
 * Floating action button untuk quick access ke AI chat
 * Tampilkan di halaman community untuk akses cepat ke chatbot
 */
export function FloatingChatButton() {
  const pathname = usePathname();

  // Jangan tampilkan di halaman curhat
  if (pathname === "/curhat") return null;

  return (
    <Link
      href="/curhat"
      className="fixed bottom-6 right-6 z-50 flex items-center gap-2 px-4 py-3 bg-violet-600 text-white rounded-full shadow-lg hover:bg-violet-700 hover:shadow-xl transition-all duration-200 hover:scale-105"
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
  );
}

/**
 * Footer dengan disclaimer
 */
export function Footer() {
  return (
    <footer className="text-center py-4 px-4">
      <p className="text-xs text-muted-foreground/60 leading-relaxed max-w-md mx-auto">
        feelit bukan layanan darurat atau pengganti bantuan profesional.
        Butuh dukungan lebih? Hubungi orang terdekat atau layanan bantuan.
      </p>
    </footer>
  );
}
