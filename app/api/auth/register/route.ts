import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import prisma from "@/lib/prisma";

/**
 * POST /api/auth/register
 * Registrasi user baru dengan email + password + ageGroup (required)
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { email, password, ageGroup } = body;

    // Validasi: email dan password harus ada
    if (!email || !password) {
      return NextResponse.json(
        { error: "Email dan password wajib diisi." },
        { status: 400 }
      );
    }

    // Validasi: ageGroup wajib
    const validAgeGroups = ["teen_13_17", "young_adult_18_24", "adult_25_34", "adult_35_49", "senior_50_plus", "prefer_not_say"];
    if (!ageGroup || !validAgeGroups.includes(ageGroup)) {
      return NextResponse.json(
        { error: "Pilih rentang usia yang valid." },
        { status: 400 }
      );
    }

    // Validasi: format email sederhana
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return NextResponse.json(
        { error: "Format email tidak valid." },
        { status: 400 }
      );
    }

    // Validasi: password minimal 8 karakter
    if (password.length < 8) {
      return NextResponse.json(
        { error: "Password minimal 8 karakter ya." },
        { status: 400 }
      );
    }

    // Cek apakah email sudah terdaftar
    const existingUser = await prisma.user.findUnique({
      where: { email: email.toLowerCase().trim() },
    });

    if (existingUser) {
      return NextResponse.json(
        { error: "Email ini sudah terdaftar. Coba login aja?" },
        { status: 400 }
      );
    }

    // Hash password
    const saltRounds = 10;
    const passwordHash = await bcrypt.hash(password, saltRounds);

    // Simpan user baru dengan ageGroup
    const user = await prisma.user.create({
      data: {
        email: email.toLowerCase().trim(),
        passwordHash,
        ageGroup,
      },
      select: {
        id: true,
        email: true,
        createdAt: true,
      },
    });

    return NextResponse.json(
      { 
        message: "Registrasi berhasil! Sekarang kamu bisa login.",
        user 
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Register error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan. Coba lagi nanti ya." },
      { status: 500 }
    );
  }
}
