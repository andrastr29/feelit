import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";

// Valid values untuk gender dan ageGroup
const VALID_GENDERS = ["female", "male", "nonbinary", "prefer_not_say"] as const;
const VALID_AGE_GROUPS = [
  "teen_13_17",
  "young_adult_18_24",
  "adult_25_34",
  "adult_35_49",
  "senior_50_plus",
  "prefer_not_say",
] as const;

type Gender = (typeof VALID_GENDERS)[number];
type AgeGroup = (typeof VALID_AGE_GROUPS)[number];

// Regex untuk validasi username: hanya huruf kecil, angka, underscore, 3-20 karakter
const USERNAME_REGEX = /^[a-z0-9_]{3,20}$/;

/**
 * GET /api/user/profile
 * Ambil profil ringan user (gender, ageGroup, username)
 * Query: ?userId=...
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get("userId");

    if (!userId) {
      return NextResponse.json(
        { error: "userId wajib diisi." },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        gender: true,
        ageGroup: true,
        username: true,
        allowTraining: true,
      },
    });

    if (!user) {
      return NextResponse.json(
        { error: "User tidak ditemukan." },
        { status: 404 }
      );
    }

    return NextResponse.json(
      {
        gender: user.gender,
        ageGroup: user.ageGroup,
        username: user.username,
        allowTraining: user.allowTraining, // null = belum pilih, true/false = sudah pilih
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Get profile error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan. Coba lagi nanti ya." },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/user/profile
 * Update profil ringan user (gender, ageGroup, username)
 * Body: { userId, gender?, ageGroup?, username? }
 */
export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    const { userId, gender, ageGroup, username, allowTraining } = body;

    if (!userId) {
      return NextResponse.json(
        { error: "userId wajib diisi." },
        { status: 400 }
      );
    }

    // Validasi gender jika diberikan
    if (gender !== undefined && gender !== null) {
      if (!VALID_GENDERS.includes(gender as Gender)) {
        return NextResponse.json(
          {
            error: `Nilai gender tidak valid. Pilihan: ${VALID_GENDERS.join(", ")}`,
          },
          { status: 400 }
        );
      }
    }

    // Validasi ageGroup jika diberikan
    if (ageGroup !== undefined && ageGroup !== null) {
      if (!VALID_AGE_GROUPS.includes(ageGroup as AgeGroup)) {
        return NextResponse.json(
          {
            error: `Nilai ageGroup tidak valid. Pilihan: ${VALID_AGE_GROUPS.join(", ")}`,
          },
          { status: 400 }
        );
      }
    }

    // Validasi username jika diberikan
    if (username !== undefined && username !== null && username !== "") {
      const trimmedUsername = username.trim().toLowerCase();
      if (!USERNAME_REGEX.test(trimmedUsername)) {
        return NextResponse.json(
          {
            error: "Username hanya boleh huruf kecil, angka, dan underscore (3-20 karakter).",
          },
          { status: 400 }
        );
      }
    }

    // Cek apakah user ada
    const existingUser = await prisma.user.findUnique({
      where: { id: userId },
    });

    if (!existingUser) {
      return NextResponse.json(
        { error: "User tidak ditemukan." },
        { status: 404 }
      );
    }

    // Build update data
    const updateData: { gender?: string | null; ageGroup?: string | null; username?: string | null; allowTraining?: boolean } = {};
    
    if (gender !== undefined) {
      updateData.gender = gender;
    }
    if (ageGroup !== undefined) {
      updateData.ageGroup = ageGroup;
    }
    if (username !== undefined) {
      // Jika username kosong, set ke null (hapus username)
      updateData.username = username ? username.trim().toLowerCase() : null;
    }
    if (allowTraining !== undefined) {
      // allowTraining harus boolean
      updateData.allowTraining = allowTraining === true;
    }

    // Update user
    const updatedUser = await prisma.user.update({
      where: { id: userId },
      data: updateData,
      select: {
        gender: true,
        ageGroup: true,
        username: true,
        allowTraining: true,
      },
    });

    return NextResponse.json(
      {
        message: "Profil diperbarui.",
        profile: {
          gender: updatedUser.gender,
          ageGroup: updatedUser.ageGroup,
          username: updatedUser.username,
          allowTraining: updatedUser.allowTraining,
        },
      },
      { status: 200 }
    );
  } catch (error) {
    // Handle unique constraint error untuk username
    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      error.code === "P2002"
    ) {
      return NextResponse.json(
        { error: "Username sudah dipakai, coba yang lain." },
        { status: 400 }
      );
    }
    console.error("Update profile error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan. Coba lagi nanti ya." },
      { status: 500 }
    );
  }
}
