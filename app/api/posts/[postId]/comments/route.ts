import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { detectRiskKeywords } from "@/lib/ai-listener";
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

// Max panjang komentar
const MAX_COMMENT_LENGTH = 280;

interface RouteContext {
  params: Promise<{ postId: string }>;
}

/**
 * GET /api/posts/{postId}/comments
 * Ambil semua komentar untuk post tertentu
 * Query: ?userId=... (opsional, untuk isOwner)
 */
export async function GET(
  request: NextRequest,
  context: RouteContext
) {
  try {
    const { postId } = await context.params;
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get("userId");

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

    // Ambil komentar dengan userId untuk cek ownership
    const comments = await prisma.postComment.findMany({
      where: { postId },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        userId: true,
        content: true,
        riskFlag: true,
        createdAt: true,
      },
    });

    // Format response (tanpa userId untuk anonimitas, tapi dengan isOwner)
    const formattedComments = comments.map((comment: {
      id: string;
      userId: string;
      content: string;
      riskFlag: RiskFlag;
      createdAt: Date;
    }) => ({
      id: comment.id,
      content: comment.content,
      riskFlag: comment.riskFlag,
      createdAt: comment.createdAt.toISOString(),
      isOwner: userId ? comment.userId === userId : false,
    }));

    return NextResponse.json(
      { comments: formattedComments },
      { status: 200 }
    );
  } catch (error) {
    console.error("Get comments error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan. Coba lagi nanti ya." },
      { status: 500 }
    );
  }
}

/**
 * POST /api/posts/{postId}/comments
 * Tambah komentar baru ke post
 * Body: { userId, content }
 */
export async function POST(
  request: NextRequest,
  context: RouteContext
) {
  try {
    const { postId } = await context.params;
    const body = await request.json();
    const { userId, content } = body;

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
    if (!trimmedContent) {
      return NextResponse.json(
        { error: "Komentar tidak boleh kosong." },
        { status: 400 }
      );
    }

    if (trimmedContent.length > MAX_COMMENT_LENGTH) {
      return NextResponse.json(
        { error: `Komentar terlalu panjang. Maksimal ${MAX_COMMENT_LENGTH} karakter.` },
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

    // Cek apakah komentar diizinkan
    if (!post.commentsEnabled) {
      return NextResponse.json(
        { error: "Komentar dimatikan untuk post ini." },
        { status: 403 }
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

    // Deteksi risk flag dari keyword
    const keywordRisk = detectRiskKeywords(trimmedContent);

    // Buat komentar
    const comment = await prisma.postComment.create({
      data: {
        postId,
        userId,
        content: trimmedContent,
        riskFlag: mapRiskFlag(keywordRisk),
      },
      select: {
        id: true,
        content: true,
        riskFlag: true,
        createdAt: true,
      },
    });

    // Return tanpa userId untuk anonimitas
    return NextResponse.json(
      {
        comment: {
          id: comment.id,
          content: comment.content,
          riskFlag: comment.riskFlag,
          createdAt: comment.createdAt.toISOString(),
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Create comment error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan. Coba lagi nanti ya." },
      { status: 500 }
    );
  }
}
