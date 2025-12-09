import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";

interface RouteContext {
  params: Promise<{ postId: string; commentId: string }>;
}

/**
 * DELETE /api/posts/{postId}/comments/{commentId}
 * Hapus komentar milik sendiri
 * Body: { userId }
 */
export async function DELETE(
  request: NextRequest,
  context: RouteContext
) {
  try {
    const { postId, commentId } = await context.params;
    const body = await request.json();
    const { userId } = body;

    // Validasi userId
    if (!userId || typeof userId !== "string" || !userId.trim()) {
      return NextResponse.json(
        { error: "userId wajib diisi." },
        { status: 400 }
      );
    }

    // Ambil komentar
    const comment = await prisma.postComment.findUnique({
      where: { id: commentId },
      select: { id: true, userId: true, postId: true },
    });

    // Cek apakah komentar ada
    if (!comment) {
      return NextResponse.json(
        { error: "Komentar tidak ditemukan." },
        { status: 404 }
      );
    }

    // Cek apakah komentar ada di post yang benar
    if (comment.postId !== postId) {
      return NextResponse.json(
        { error: "Komentar tidak ditemukan." },
        { status: 404 }
      );
    }

    // Cek kepemilikan
    if (comment.userId !== userId) {
      return NextResponse.json(
        { error: "Kamu tidak bisa menghapus komentar ini." },
        { status: 403 }
      );
    }

    // Hapus komentar
    await prisma.postComment.delete({
      where: { id: commentId },
    });

    // Hitung ulang comment count
    const commentCount = await prisma.postComment.count({
      where: { postId },
    });

    return NextResponse.json(
      { 
        message: "Komentar berhasil dihapus.",
        commentCount 
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Delete comment error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan. Coba lagi nanti ya." },
      { status: 500 }
    );
  }
}
