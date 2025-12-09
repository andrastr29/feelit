import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { safeDecrypt } from "@/lib/encryption";

/**
 * GET /api/chat/conversations
 * Ambil semua conversation milik user
 * Query: ?userId=...
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get("userId");

    // Validasi userId
    if (!userId) {
      return NextResponse.json(
        { error: "userId wajib diisi." },
        { status: 400 }
      );
    }

    // Cek apakah user ada
    const user = await prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      return NextResponse.json(
        { error: "User tidak ditemukan." },
        { status: 404 }
      );
    }

    // Ambil conversations dengan pesan terakhir untuk preview
    const conversations = await prisma.conversation.findMany({
      where: { userId },
      orderBy: { updatedAt: "desc" },
      include: {
        messages: {
          orderBy: { createdAt: "desc" },
          take: 1,
          select: {
            content: true,
            role: true,
          },
        },
      },
    });

    // Format response dengan lastMessagePreview (decrypted)
    const result = conversations.map((conv) => {
      const lastMessage = conv.messages[0];
      let lastMessagePreview: string | null = null;

      if (lastMessage) {
        // Decrypt content dulu sebelum potong preview
        const decryptedContent = safeDecrypt(lastMessage.content);
        const preview = decryptedContent.substring(0, 100);
        lastMessagePreview = decryptedContent.length > 100 
          ? `${preview}...` 
          : preview;
      }

      return {
        id: conv.id,
        title: conv.title,
        mood: conv.mood,
        allowTraining: conv.allowTraining,
        createdAt: conv.createdAt,
        updatedAt: conv.updatedAt,
        lastMessagePreview,
      };
    });

    return NextResponse.json({ conversations: result }, { status: 200 });
  } catch (error) {
    console.error("Get conversations error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan. Coba lagi nanti ya." },
      { status: 500 }
    );
  }
}

/**
 * POST /api/chat/conversations
 * Buat conversation baru
 * Body: { userId, title?, mood?, allowTraining? }
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { userId, title, mood, allowTraining } = body;

    // Validasi userId
    if (!userId) {
      return NextResponse.json(
        { error: "userId wajib diisi." },
        { status: 400 }
      );
    }

    // Cek apakah user ada
    const user = await prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      return NextResponse.json(
        { error: "User tidak ditemukan." },
        { status: 404 }
      );
    }

    // Buat conversation baru
    const conversation = await prisma.conversation.create({
      data: {
        userId,
        title: title || null,
        mood: mood || null,
        allowTraining: allowTraining ?? false,
      },
    });

    return NextResponse.json(
      {
        message: "Conversation berhasil dibuat.",
        conversation,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Create conversation error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan. Coba lagi nanti ya." },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/chat/conversations
 * Update conversation (title)
 * Body: { conversationId, userId, title }
 */
export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    const { conversationId, userId, title } = body;

    // Validasi parameter
    if (!conversationId || !userId) {
      return NextResponse.json(
        { error: "conversationId dan userId wajib diisi." },
        { status: 400 }
      );
    }

    // Cari conversation dan verifikasi ownership
    const conversation = await prisma.conversation.findUnique({
      where: { id: conversationId },
    });

    if (!conversation) {
      return NextResponse.json(
        { error: "Conversation tidak ditemukan." },
        { status: 404 }
      );
    }

    if (conversation.userId !== userId) {
      return NextResponse.json(
        { error: "Kamu tidak punya akses ke conversation ini." },
        { status: 403 }
      );
    }

    // Update conversation
    const updated = await prisma.conversation.update({
      where: { id: conversationId },
      data: {
        title: title ?? conversation.title,
      },
    });

    return NextResponse.json(
      {
        message: "Conversation berhasil diupdate.",
        conversation: updated,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Update conversation error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan. Coba lagi nanti ya." },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/chat/conversations
 * Hapus conversation beserta semua messages-nya
 * Body: { conversationId, userId }
 */
export async function DELETE(request: NextRequest) {
  try {
    const body = await request.json();
    const { conversationId, userId } = body;

    // Validasi parameter
    if (!conversationId || !userId) {
      return NextResponse.json(
        { error: "conversationId dan userId wajib diisi." },
        { status: 400 }
      );
    }

    // Cari conversation dan verifikasi ownership
    const conversation = await prisma.conversation.findUnique({
      where: { id: conversationId },
    });

    if (!conversation) {
      return NextResponse.json(
        { error: "Conversation tidak ditemukan." },
        { status: 404 }
      );
    }

    if (conversation.userId !== userId) {
      return NextResponse.json(
        { error: "Kamu tidak punya akses ke conversation ini." },
        { status: 403 }
      );
    }

    // Delete conversation (messages akan cascade delete karena onDelete: Cascade di schema)
    await prisma.conversation.delete({
      where: { id: conversationId },
    });

    return NextResponse.json(
      { message: "Conversation berhasil dihapus." },
      { status: 200 }
    );
  } catch (error) {
    console.error("Delete conversation error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan. Coba lagi nanti ya." },
      { status: 500 }
    );
  }
}
