import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import prisma from "@/lib/prisma";

/**
 * POST /api/auth/login
 * Login user dengan email + password
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { email, password } = body;

    // Validasi: email dan password harus ada
    if (!email || !password) {
      return NextResponse.json(
        { error: "Email dan password wajib diisi." },
        { status: 400 }
      );
    }

    // Cari user berdasarkan email
    const user = await prisma.user.findUnique({
      where: { email: email.toLowerCase().trim() },
    });

    // Jika user tidak ditemukan, tetap compare dummy hash untuk timing safety
    // lalu kembalikan error umum
    if (!user) {
      // Dummy compare untuk mencegah timing attack
      await bcrypt.compare(password, "$2a$10$dummyhashtopreventtimingattack");
      return NextResponse.json(
        { error: "Email atau password salah." },
        { status: 401 }
      );
    }

    // Bandingkan password
    const isPasswordValid = await bcrypt.compare(password, user.passwordHash);

    if (!isPasswordValid) {
      return NextResponse.json(
        { error: "Email atau password salah." },
        { status: 401 }
      );
    }

    // Login berhasil - untuk sementara kembalikan data user
    // TODO: Nanti tambahkan JWT atau session cookie di sini
    return NextResponse.json(
      {
        message: "Login berhasil!",
        user: {
          id: user.id,
          email: user.email,
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Login error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan. Coba lagi nanti ya." },
      { status: 500 }
    );
  }
}
