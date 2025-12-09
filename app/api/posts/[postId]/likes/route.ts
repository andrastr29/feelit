import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";

interface RouteContext {
  params: Promise<{ postId: string }>;
}

/**
 * POST /api/posts/{postId}/likes
 * Like post (idempotent - kalau sudah like, tidak error)
 * Body: { userId }
 */
export async function POST(
  request: NextRequest,
  context: RouteContext
) {
  try {
    const { postId } = await context.params;
    const body = await request.json();
    const { userId } = body;

    // Validasi userId
    if (!userId || typeof userId !== "string" || !userId.trim()) {
      return NextResponse.json(
        { error: "userId wajib diisi." },
        { status: 400 }
      );
    }

    // Cek apakah post exists
    const post = await prisma.post.findUnique({
      where: { id: postId },
    });

    if (!post) {
      return NextResponse.json(
        { error: "Post tidak ditemukan." },
        { status: 404 }
      );
    }

    // Cek apakah user exists
    const user = await prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      return NextResponse.json(
        { error: "User tidak ditemukan." },
        { status: 404 }
      );
    }

    // Cek apakah sudah like
    const existingLike = await prisma.postLike.findUnique({
      where: {
        postId_userId: {
          postId,
          userId,
        },
      },
    });

    // Jika belum like, buat like baru
    if (!existingLike) {
      await prisma.postLike.create({
        data: {
          postId,
          userId,
        },
      });
    }

    // Hitung total likes
    const likeCount = await prisma.postLike.count({
      where: { postId },
    });

    return NextResponse.json(
      {
        liked: true,
        likeCount,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Like post error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan. Coba lagi nanti ya." },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/posts/{postId}/likes
 * Unlike post (idempotent - kalau belum like, tidak error)
 * Body: { userId }
 */
export async function DELETE(
  request: NextRequest,
  context: RouteContext
) {
  try {
    const { postId } = await context.params;
    const body = await request.json();
    const { userId } = body;

    // Validasi userId
    if (!userId || typeof userId !== "string" || !userId.trim()) {
      return NextResponse.json(
        { error: "userId wajib diisi." },
        { status: 400 }
      );
    }

    // Cek apakah post exists
    const post = await prisma.post.findUnique({
      where: { id: postId },
    });

    if (!post) {
      return NextResponse.json(
        { error: "Post tidak ditemukan." },
        { status: 404 }
      );
    }

    // Hapus like jika ada (tidak error kalau tidak ada)
    try {
      await prisma.postLike.delete({
        where: {
          postId_userId: {
            postId,
            userId,
          },
        },
      });
    } catch {
      // Like tidak ditemukan, abaikan
    }

    // Hitung total likes
    const likeCount = await prisma.postLike.count({
      where: { postId },
    });

    return NextResponse.json(
      {
        liked: false,
        likeCount,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Unlike post error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan. Coba lagi nanti ya." },
      { status: 500 }
    );
  }
}
