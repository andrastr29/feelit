import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { detectRiskKeywords } from "@/lib/ai-listener";
import { encrypt, safeDecrypt } from "@/lib/encryption";
import { RiskFlag } from "@prisma/client";

// Helper: map risk flag string ke enum Prisma
const mapRiskFlag = (flag: string): RiskFlag => {
  switch (flag) {
    case "self_harm":
      return "SELF_HARM";
    case "violence":
      return "VIOLENCE";
    case "crisis":
      return "CRISIS";
    default:
      return "NONE";
  }
};

/**
 * GET /api/posts
 * List semua post (dengan pagination cursor-based)
 * Query: ?userId=...&cursor=...&limit=...
 * userId opsional - jika ada, akan menentukan likedByCurrentUser dan isOwner
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get("userId"); // Opsional - bisa null
    const cursor = searchParams.get("cursor");
    const limitParam = searchParams.get("limit");

    // Parse limit dengan default 20, max 50
    let limit = 20;
    if (limitParam) {
      const parsed = parseInt(limitParam, 10);
      if (!isNaN(parsed) && parsed > 0) {
        limit = Math.min(parsed, 50);
      }
    }

    // Build query - include user untuk username, juga ambil userId untuk ownership check
    const posts = await prisma.post.findMany({
      take: limit + 1, // Ambil 1 extra untuk cek apakah ada next page
      ...(cursor && {
        cursor: { id: cursor },
        skip: 1, // Skip cursor item
      }),
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        userId: true, // Untuk cek isOwner
        content: true,
        imageUrl: true,
        allowTraining: true, // Untuk cek apakah perlu decrypt
        commentsEnabled: true,
        isAnonymous: true,
        riskFlag: true,
        createdAt: true,
        updatedAt: true, // Untuk cek apakah post pernah diedit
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
    });

    // Cek apakah ada next page
    let nextCursor: string | null = null;
    if (posts.length > limit) {
      const nextItem = posts.pop();
      nextCursor = nextItem?.id ?? null;
    }

    // Ambil semua postId yang di-like oleh user ini (jika logged in)
    let likedPostIds = new Set<string>();
    if (userId) {
      const userLikes = await prisma.postLike.findMany({
        where: {
          userId,
          postId: { in: posts.map((p: { id: string }) => p.id) },
        },
        select: { postId: true },
      });
      likedPostIds = new Set(userLikes.map((l: { postId: string }) => l.postId));
    }

    // Format response (tanpa userId untuk anonimitas, tapi dengan isOwner)
    const formattedPosts = posts.map((post: {
      id: string;
      userId: string;
      content: string;
      imageUrl: string | null;
      allowTraining: boolean;
      commentsEnabled: boolean;
      isAnonymous: boolean;
      riskFlag: RiskFlag;
      createdAt: Date;
      updatedAt: Date;
      user: { username: string | null };
      _count: { likes: number; comments: number };
    }) => {
      // Tentukan displayName
      let displayName = "Anonim";
      if (!post.isAnonymous && post.user.username) {
        displayName = post.user.username;
      }

      // Decrypt content jika perlu (allowTraining=false means encrypted)
      const decryptedContent = safeDecrypt(post.content);

      return {
        id: post.id,
        content: decryptedContent,
        imageUrl: post.imageUrl,
        commentsEnabled: post.commentsEnabled,
        isAnonymous: post.isAnonymous,
        riskFlag: post.riskFlag,
        createdAt: post.createdAt.toISOString(),
        updatedAt: post.updatedAt.toISOString(),
        likeCount: post._count.likes,
        commentCount: post._count.comments,
        likedByCurrentUser: likedPostIds.has(post.id),
        displayName,
        isOwner: post.userId === userId,
      };
    });

    return NextResponse.json(
      {
        posts: formattedPosts,
        nextCursor,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Get posts error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan. Coba lagi nanti ya." },
      { status: 500 }
    );
  }
}

/**
 * POST /api/posts
 * Buat post baru
 * Body: { userId, content, allowTraining?, commentsEnabled?, isAnonymous? }
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { userId, content, commentsEnabled, isAnonymous } = body;

    // Validasi userId
    if (!userId || typeof userId !== "string" || !userId.trim()) {
      return NextResponse.json(
        { error: "userId wajib diisi." },
        { status: 400 }
      );
    }

    // Validasi content
    if (!content || typeof content !== "string") {
      return NextResponse.json(
        { error: "content wajib diisi." },
        { status: 400 }
      );
    }

    const trimmedContent = content.trim();
    if (trimmedContent.length < 3) {
      return NextResponse.json(
        { error: "Tulis sedikit lebih panjang ya :)" },
        { status: 400 }
      );
    }

    if (trimmedContent.length > 5000) {
      return NextResponse.json(
        { error: "Teks terlalu panjang. Maksimal 5000 karakter." },
        { status: 400 }
      );
    }

    // Cek apakah user exists dan ambil allowTraining setting
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, username: true, allowTraining: true },
    });

    if (!user) {
      return NextResponse.json(
        { error: "User tidak ditemukan." },
        { status: 404 }
      );
    }

    // Default isAnonymous = true jika tidak dikirim
    const finalIsAnonymous = isAnonymous !== false;

    // Validasi: jika non-anonim, user harus punya username
    if (!finalIsAnonymous && (!user.username || !user.username.trim())) {
      return NextResponse.json(
        { error: "Untuk posting non-anonim, kamu perlu mengatur username dulu." },
        { status: 400 }
      );
    }

    // Deteksi risk flag dari keyword (before encryption)
    const keywordRisk = detectRiskKeywords(trimmedContent);

    // Encrypt content jika user pilih privasi (allowTraining = false atau null)
    const userAllowTraining = user.allowTraining === true;
    const shouldEncrypt = !userAllowTraining;
    const contentToStore = shouldEncrypt ? encrypt(trimmedContent) : trimmedContent;

    // Buat post
    const post = await prisma.post.create({
      data: {
        userId,
        content: contentToStore,
        allowTraining: userAllowTraining, // Use user's setting, not request body
        commentsEnabled: commentsEnabled ?? true,
        isAnonymous: finalIsAnonymous,
        riskFlag: mapRiskFlag(keywordRisk),
      },
      select: {
        id: true,
        content: true,
        imageUrl: true,
        commentsEnabled: true,
        isAnonymous: true,
        riskFlag: true,
        createdAt: true,
      },
    });

    // Tentukan displayName untuk response
    let displayName = "Anonim";
    if (!post.isAnonymous && user.username) {
      displayName = user.username;
    }

    // Return tanpa userId untuk anonimitas (dengan original content, bukan encrypted)
    return NextResponse.json(
      {
        post: {
          id: post.id,
          content: trimmedContent, // Return original, bukan encrypted
          imageUrl: post.imageUrl,
          commentsEnabled: post.commentsEnabled,
          riskFlag: post.riskFlag,
          createdAt: post.createdAt.toISOString(),
          likeCount: 0,
          commentCount: 0,
          likedByCurrentUser: false,
          displayName,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Create post error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan. Coba lagi nanti ya." },
      { status: 500 }
    );
  }
}
