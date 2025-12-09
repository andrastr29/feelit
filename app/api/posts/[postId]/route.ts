import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { encrypt, safeDecrypt } from "@/lib/encryption";

interface RouteContext {
  params: Promise<{ postId: string }>;
}

// Max panjang konten post
const MAX_CONTENT_LENGTH = 500;

/**
 * PATCH /api/posts/{postId}
 * Edit post milik sendiri (content, commentsEnabled, isAnonymous)
 * Body: { userId, content?, commentsEnabled?, isAnonymous? }
 */
export async function PATCH(
  request: NextRequest,
  context: RouteContext
) {
  try {
    const { postId } = await context.params;
    const body = await request.json();
    const { userId, content, commentsEnabled, isAnonymous } = body;

    // Validasi userId
    if (!userId || typeof userId !== "string" || !userId.trim()) {
      return NextResponse.json(
        { error: "userId wajib diisi." },
        { status: 400 }
      );
    }

    // Ambil post dengan data user untuk username check
    const post = await prisma.post.findUnique({
      where: { id: postId },
      select: {
        id: true,
        userId: true,
        content: true,
        allowTraining: true,
        commentsEnabled: true,
        isAnonymous: true,
      },
    });

    // Cek apakah post ada
    if (!post) {
      return NextResponse.json(
        { error: "Post tidak ditemukan." },
        { status: 404 }
      );
    }

    // Cek kepemilikan
    if (post.userId !== userId) {
      return NextResponse.json(
        { error: "Kamu tidak bisa mengedit post ini." },
        { status: 403 }
      );
    }

    // Siapkan data untuk update
    const dataUpdate: {
      content?: string;
      commentsEnabled?: boolean;
      isAnonymous?: boolean;
    } = {};

    // Validasi dan set content jika dikirim
    if (content !== undefined) {
      if (typeof content !== "string") {
        return NextResponse.json(
          { error: "content harus berupa string." },
          { status: 400 }
        );
      }
      const trimmedContent = content.trim();
      if (trimmedContent.length === 0) {
        return NextResponse.json(
          { error: "Konten tidak boleh kosong." },
          { status: 400 }
        );
      }
      if (trimmedContent.length > MAX_CONTENT_LENGTH) {
        return NextResponse.json(
          { error: `Konten terlalu panjang. Maksimal ${MAX_CONTENT_LENGTH} karakter.` },
          { status: 400 }
        );
      }
      // Encrypt jika post allowTraining = false
      dataUpdate.content = post.allowTraining ? trimmedContent : encrypt(trimmedContent);
    }

    // Set commentsEnabled jika dikirim
    if (commentsEnabled !== undefined) {
      dataUpdate.commentsEnabled = commentsEnabled === true;
    }

    // Validasi dan set isAnonymous jika dikirim
    if (isAnonymous !== undefined) {
      const newIsAnonymous = isAnonymous === true;
      
      // Jika mau non-anonim, cek apakah user punya username
      if (!newIsAnonymous) {
        const user = await prisma.user.findUnique({
          where: { id: userId },
          select: { username: true },
        });
        
        if (!user?.username || !user.username.trim()) {
          return NextResponse.json(
            { error: "Untuk posting non-anonim, kamu perlu mengatur username dulu." },
            { status: 400 }
          );
        }
      }
      
      dataUpdate.isAnonymous = newIsAnonymous;
    }

    // Jika tidak ada field yang di-update, return error
    if (Object.keys(dataUpdate).length === 0) {
      return NextResponse.json(
        { error: "Tidak ada field yang diubah." },
        { status: 400 }
      );
    }

    // Update post
    const updatedPost = await prisma.post.update({
      where: { id: postId },
      select: {
        id: true,
        content: true,
        imageUrl: true,
        commentsEnabled: true,
        isAnonymous: true,
        riskFlag: true,
        createdAt: true,
        updatedAt: true,
        user: {
          select: {
            username: true,
          },
        },
        _count: {
          select: {
            likes: true,
            comments: true,
          },
        },
      },
      data: dataUpdate,
    });

    // Cek like status untuk user ini
    const userLike = await prisma.postLike.findUnique({
      where: {
        postId_userId: {
          postId,
          userId,
        },
      },
    });

    // Tentukan displayName
    let displayName = "Anonim";
    if (!updatedPost.isAnonymous && updatedPost.user.username) {
      displayName = updatedPost.user.username;
    }

    // Decrypt content untuk response
    const decryptedContent = safeDecrypt(updatedPost.content);

    // Return post yang sudah di-update dengan shape yang sama seperti GET /api/posts
    return NextResponse.json(
      {
        post: {
          id: updatedPost.id,
          content: decryptedContent,
          imageUrl: updatedPost.imageUrl,
          commentsEnabled: updatedPost.commentsEnabled,
          isAnonymous: updatedPost.isAnonymous,
          riskFlag: updatedPost.riskFlag,
          createdAt: updatedPost.createdAt.toISOString(),
          updatedAt: updatedPost.updatedAt.toISOString(),
          likeCount: updatedPost._count.likes,
          commentCount: updatedPost._count.comments,
          likedByCurrentUser: !!userLike,
          displayName,
          isOwner: true,
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Edit post error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan. Coba lagi nanti ya." },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/posts/{postId}
 * Hapus post milik sendiri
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

    // Ambil post
    const post = await prisma.post.findUnique({
      where: { id: postId },
      select: { id: true, userId: true },
    });

    // Cek apakah post ada
    if (!post) {
      return NextResponse.json(
        { error: "Post tidak ditemukan." },
        { status: 404 }
      );
    }

    // Cek kepemilikan
    if (post.userId !== userId) {
      return NextResponse.json(
        { error: "Kamu tidak bisa menghapus post ini." },
        { status: 403 }
      );
    }

    // Hapus post (likes & comments akan terhapus via cascade)
    await prisma.post.delete({
      where: { id: postId },
    });

    return NextResponse.json(
      { message: "Post berhasil dihapus." },
      { status: 200 }
    );
  } catch (error) {
    console.error("Delete post error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan. Coba lagi nanti ya." },
      { status: 500 }
    );
  }
}
