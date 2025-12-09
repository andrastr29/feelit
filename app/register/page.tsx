"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";

const AGE_GROUP_OPTIONS = [
  { value: "", label: "Pilih rentang usia..." },
  { value: "teen_13_17", label: "13–17 tahun" },
  { value: "young_adult_18_24", label: "18–24 tahun" },
  { value: "adult_25_34", label: "25–34 tahun" },
  { value: "adult_35_49", label: "35–49 tahun" },
  { value: "senior_50_plus", label: "50+ tahun" },
  { value: "prefer_not_say", label: "Tidak mau bilang" },
];

export default function RegisterPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [ageGroup, setAgeGroup] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    // Validasi ageGroup
    if (!ageGroup) {
      setError("Pilih rentang usia dulu ya.");
      return;
    }

    setIsLoading(true);

    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, ageGroup }),
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.error || "Gagal mendaftar. Coba lagi ya.");
        return;
      }

      // Sukses
      setSuccess(true);
      setTimeout(() => {
        router.push("/login");
      }, 1500);
    } catch {
      setError("Sepertinya ada gangguan. Coba lagi nanti ya.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-80px)] flex items-center justify-center">
      <div className="w-full max-w-sm rounded-2xl shadow-md bg-white p-6 md:p-8 space-y-6">
        {/* Header */}
        <div className="text-center space-y-1">
          <h1 className="text-2xl font-bold text-foreground">
            Buat akun feelit
          </h1>
          <p className="text-sm text-muted-foreground">
            Biar ceritamu tersimpan dan bisa dilanjut kapan aja.
          </p>
        </div>

        {success ? (
          // Success state
          <div className="text-center space-y-3 py-4">
            <div className="text-4xl">✨</div>
            <p className="text-foreground font-medium">Pendaftaran berhasil!</p>
            <p className="text-sm text-muted-foreground">
              Mengalihkan ke halaman login...
            </p>
          </div>
        ) : (
          // Form
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Email */}
            <div className="space-y-2">
              <Label htmlFor="email" className="text-sm font-medium">
                Email
              </Label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="email@contoh.com"
                required
                disabled={isLoading}
                className="w-full px-3 py-2 text-sm border border-input rounded-md bg-background focus:outline-none focus:ring-2 focus:ring-violet-200 focus:border-violet-300 disabled:opacity-50 transition-colors"
              />
            </div>

            {/* Password */}
            <div className="space-y-2">
              <Label htmlFor="password" className="text-sm font-medium">
                Password
              </Label>
              <input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimal 8 karakter"
                required
                minLength={8}
                disabled={isLoading}
                className="w-full px-3 py-2 text-sm border border-input rounded-md bg-background focus:outline-none focus:ring-2 focus:ring-violet-200 focus:border-violet-300 disabled:opacity-50 transition-colors"
              />
            </div>

            {/* Age Group */}
            <div className="space-y-2">
              <Label htmlFor="ageGroup" className="text-sm font-medium">
                Rentang usia <span className="text-red-500">*</span>
              </Label>
              <select
                id="ageGroup"
                value={ageGroup}
                onChange={(e) => setAgeGroup(e.target.value)}
                required
                disabled={isLoading}
                className="w-full px-3 py-2 text-sm border border-input rounded-md bg-background focus:outline-none focus:ring-2 focus:ring-violet-200 focus:border-violet-300 disabled:opacity-50 transition-colors"
              >
                {AGE_GROUP_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <p className="text-xs text-muted-foreground">
                Ini bantu AI menyesuaikan gaya bahasa saat kamu curhat.
              </p>
            </div>

            {/* Error */}
            {error && (
              <p className="text-sm text-destructive/90 bg-destructive/10 rounded-lg px-3 py-2">
                {error}
              </p>
            )}

            {/* Submit */}
            <Button
              type="submit"
              className="w-full"
              size="lg"
              disabled={isLoading}
            >
              {isLoading ? (
                <span className="flex items-center justify-center gap-2">
                  <svg className="animate-spin h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  Mendaftar...
                </span>
              ) : "Daftar"}
            </Button>
          </form>
        )}

        {/* Link to login */}
        {!success && (
          <p className="text-center text-sm text-muted-foreground">
            Sudah punya akun?{" "}
            <Link href="/login" className="text-violet-600 hover:underline font-medium">
              Masuk di sini
            </Link>
          </p>
        )}
      </div>
    </div>
  );
}
