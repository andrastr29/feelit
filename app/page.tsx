"use client";

import { Button } from "@/components/ui/button";
import Link from "next/link";
import Image from "next/image";
import { useAuth } from "@/hooks/useAuth";

export default function LandingPage() {
  const { currentUser, isCheckingAuth } = useAuth();

  // Loading state
  if (isCheckingAuth) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-teal-50 to-white">
        <div className="flex gap-1">
          <span className="w-2 h-2 bg-teal-400 rounded-full animate-bounce" style={{ animationDelay: "0ms" }}></span>
          <span className="w-2 h-2 bg-teal-400 rounded-full animate-bounce" style={{ animationDelay: "150ms" }}></span>
          <span className="w-2 h-2 bg-teal-400 rounded-full animate-bounce" style={{ animationDelay: "300ms" }}></span>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-b from-teal-50/50 via-white to-gray-50">
      {/* Header */}
      <header className="w-full px-4 py-4">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2 hover:opacity-80 transition-opacity">
            <Image src="/logo.png" alt="feelit" width={360} height={96} className="h-16  w-auto" />
          </Link>
          
          <div className="flex items-center gap-3">
            {currentUser ? (
              <Link href="/curhat">
                <Button size="sm">Mulai Curhat</Button>
              </Link>
            ) : (
              <>
                <Link href="/login">
                  <Button variant="ghost" size="sm">Masuk</Button>
                </Link>
                <Link href="/register">
                  <Button size="sm">Daftar</Button>
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <main className="flex-1 flex flex-col items-center justify-center px-4 py-12 md:py-20">
        <div className="max-w-2xl mx-auto text-center space-y-6">
          {/* Tagline */}
          <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-teal-100 text-teal-700 rounded-full text-sm font-medium">
            <span>🌿</span>
            <span>Ruang aman untuk hatimu</span>
          </div>

          {/* Main Headline */}
          <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold text-gray-900 leading-tight">
            Ceritakan apa yang{" "}
            <span className="text-teal-600">kamu rasakan</span>
          </h1>

          {/* Subheadline */}
          <p className="text-lg md:text-xl text-gray-600 max-w-xl mx-auto leading-relaxed">
            Curhat ke AI yang mendengarkan tanpa menghakimi, atau berbagi cerita secara anonim di komunitas yang saling mendukung.
          </p>

          {/* CTA Buttons */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
            <Link href={currentUser ? "/curhat" : "/register"}>
              <Button size="lg" className="w-full sm:w-auto px-8 py-6 text-base">
                💬 Mulai Curhat ke AI
              </Button>
            </Link>
            <Link href="/ruang">
              <Button variant="outline" size="lg" className="w-full sm:w-auto px-8 py-6 text-base">
                🏠 Lihat Ruang Bersama
              </Button>
            </Link>
          </div>

          {/* Trust indicators */}
          <p className="text-sm text-gray-500 pt-2">
            100% anonim · Gratis · Tanpa judgement
          </p>
        </div>

        {/* Features Section */}
        <div className="max-w-4xl mx-auto mt-20 md:mt-28 grid grid-cols-1 md:grid-cols-3 gap-6 md:gap-8 px-4">
          {/* Feature 1 */}
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 hover:shadow-md transition-shadow">
            <div className="w-12 h-12 bg-teal-100 rounded-xl flex items-center justify-center text-2xl mb-4">
              🤖
            </div>
            <h3 className="text-lg font-semibold text-gray-900 mb-2">AI Pendengar</h3>
            <p className="text-gray-600 text-sm leading-relaxed">
              Curhat kapan aja ke AI yang empatik dan responsif. Dia gak bakal judge atau ceramahin kamu.
            </p>
          </div>

          {/* Feature 2 */}
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 hover:shadow-md transition-shadow">
            <div className="w-12 h-12 bg-amber-100 rounded-xl flex items-center justify-center text-2xl mb-4">
              🫂
            </div>
            <h3 className="text-lg font-semibold text-gray-900 mb-2">Ruang Bersama</h3>
            <p className="text-gray-600 text-sm leading-relaxed">
              Berbagi cerita secara anonim dan dapat dukungan dari orang lain yang paham perasaanmu.
            </p>
          </div>

          {/* Feature 3 */}
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 hover:shadow-md transition-shadow">
            <div className="w-12 h-12 bg-rose-100 rounded-xl flex items-center justify-center text-2xl mb-4">
              🔒
            </div>
            <h3 className="text-lg font-semibold text-gray-900 mb-2">Privasi Terjaga</h3>
            <p className="text-gray-600 text-sm leading-relaxed">
              Semua percakapan terenkripsi. Kamu bisa curhat tanpa khawatir identitasmu terbongkar.
            </p>
          </div>
        </div>

        {/* Social Proof / Quote */}
        <div className="max-w-xl mx-auto mt-16 md:mt-24 text-center px-4">
          <div className="bg-gray-50 rounded-2xl p-6 md:p-8 border border-gray-100">
            <p className="text-gray-700 italic leading-relaxed">
              &ldquo;Kadang kita cuma butuh didengar, tanpa disuruh kuat atau move on. feelit ngasih ruang buat itu.&rdquo;
            </p>
            <p className="text-sm text-gray-500 mt-3">— Anonim</p>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="w-full px-4 py-8 border-t border-gray-100">
        <div className="max-w-5xl mx-auto">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <Link href="/" className="flex items-center gap-2 hover:opacity-80 transition-opacity">
              <Image src="/icon.png" alt="feelit" width={24} height={24} className="h-6 w-6" />
              <span className="text-sm font-medium text-gray-700">feelit</span>
            </Link>
            
            <p className="text-xs text-gray-500 text-center md:text-right max-w-md">
              feelit bukan layanan darurat atau pengganti bantuan profesional.
              Butuh dukungan lebih? Hubungi orang terdekat atau layanan bantuan kesehatan mental.
            </p>
          </div>
          
          <div className="flex items-center justify-center gap-6 mt-6 text-sm text-gray-500">
            <Link href="/ruang" className="hover:text-teal-600 transition-colors">
              Ruang Bersama
            </Link>
            <Link href="/curhat" className="hover:text-teal-600 transition-colors">
              Curhat AI
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
