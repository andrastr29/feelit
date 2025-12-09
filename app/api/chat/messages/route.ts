import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { generateVentReply, generateConversationTitle } from "@/lib/ai-listener";
import { checkRateLimitForUser, RATE_LIMIT_ERROR_MESSAGE } from "@/lib/rate-limit";
import { encrypt, safeDecrypt } from "@/lib/encryption";
import { RiskFlag } from "@prisma/client";

/**
 * GET /api/chat/messages
 * Ambil semua message dalam conversation
 * Query: ?conversationId=...&userId=...
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const conversationId = searchParams.get("conversationId");
    const userId = searchParams.get("userId");

    // Validasi parameter
    if (!conversationId) {
      return NextResponse.json(
        { error: "conversationId wajib diisi." },
        { status: 400 }
      );
    }

    // Cari conversation dan verifikasi ownership jika userId diberikan
    const conversation = await prisma.conversation.findUnique({
      where: { id: conversationId },
    });

    if (!conversation) {
      return NextResponse.json(
        { error: "Conversation tidak ditemukan." },
        { status: 404 }
      );
    }

    // Jika userId diberikan, verifikasi ownership
    if (userId && conversation.userId !== userId) {
      return NextResponse.json(
        { error: "Kamu tidak punya akses ke conversation ini." },
        { status: 403 }
      );
    }

    // Ambil semua messages, urut ascending (oldest first)
    const messages = await prisma.message.findMany({
      where: { conversationId },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        role: true,
        content: true,
        riskFlag: true,
        createdAt: true,
      },
    });

    // Decrypt content jika perlu (untuk allowTraining=false)
    const decryptedMessages = messages.map((msg) => ({
      ...msg,
      content: safeDecrypt(msg.content),
    }));

    return NextResponse.json({ messages: decryptedMessages }, { status: 200 });
  } catch (error) {
    console.error("Get messages error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan. Coba lagi nanti ya." },
      { status: 500 }
    );
  }
}

/**
 * POST /api/chat/messages
 * Kirim pesan baru dan dapatkan balasan AI
 * Body: { conversationId, userId, content }
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { conversationId, userId, content } = body;

    // Validasi parameter
    if (!conversationId || !userId || !content) {
      return NextResponse.json(
        { error: "conversationId, userId, dan content wajib diisi." },
        { status: 400 }
      );
    }

    // Validasi content tidak kosong
    const trimmedContent = content.trim();
    if (!trimmedContent) {
      return NextResponse.json(
        { error: "Boleh tulis sedikit dulu ya :)" },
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

    // Rate limit check - SEBELUM memanggil AI
    const rateLimitResult = await checkRateLimitForUser(userId);
    if (!rateLimitResult.allowed) {
      return NextResponse.json(
        { error: RATE_LIMIT_ERROR_MESSAGE },
        { status: 429 }
      );
    }

    // Ambil profil user untuk konteks AI DAN setting allowTraining
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { gender: true, ageGroup: true, allowTraining: true },
    });

    // Ambil conversation history untuk konteks AI (max 10 pesan terakhir)
    const previousMessages = await prisma.message.findMany({
      where: { conversationId },
      orderBy: { createdAt: "asc" },
      take: 10, // Limit untuk hemat token
      select: {
        role: true,
        content: true,
      },
    });

    // Convert ke format yang dibutuhkan AI dan decrypt jika perlu
    const conversationHistory = previousMessages.map((msg) => ({
      role: msg.role === "USER" ? "user" as const : "assistant" as const,
      content: safeDecrypt(msg.content),
    }));

    // 1. Simpan message dari user
    // Encrypt content jika user pilih privasi (allowTraining = false atau null)
    const shouldEncrypt = user?.allowTraining !== true;
    const contentToStore = shouldEncrypt ? encrypt(trimmedContent) : trimmedContent;

    const userMessage = await prisma.message.create({
      data: {
        conversationId,
        role: "USER",
        content: contentToStore,
        riskFlag: "NONE",
      },
    });

    // 2. Panggil AI listener untuk generate respons dengan conversation history
    const aiResponse = await generateVentReply({
      text: trimmedContent,
      mood: conversation.mood,
      gender: user?.gender ?? null,
      ageGroup: user?.ageGroup ?? null,
      conversationHistory,
    });

    // Map riskFlag string ke enum Prisma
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

    // 3. Simpan message dari AI
    // Encrypt AI reply juga jika user pilih private
    const aiContentToStore = shouldEncrypt ? encrypt(aiResponse.aiReply) : aiResponse.aiReply;

    const aiMessage = await prisma.message.create({
      data: {
        conversationId,
        role: "AI",
        content: aiContentToStore,
        riskFlag: mapRiskFlag(aiResponse.riskFlag),
      },
    });

    // Update riskFlag pada user message jika ada risiko terdeteksi
    if (aiResponse.riskFlag !== "none") {
      await prisma.message.update({
        where: { id: userMessage.id },
        data: { riskFlag: mapRiskFlag(aiResponse.riskFlag) },
      });
    }

    // 4. Update conversation updatedAt
    await prisma.conversation.update({
      where: { id: conversationId },
      data: { updatedAt: new Date() },
    });

    // 5. Auto-generate title jika ini pesan pertama dan belum ada title
    if (!conversation.title && conversationHistory.length === 0) {
      // Generate title secara async (non-blocking)
      generateConversationTitle(trimmedContent).then(async (generatedTitle) => {
        try {
          await prisma.conversation.update({
            where: { id: conversationId },
            data: { title: generatedTitle },
          });
        } catch (err) {
          console.error("Failed to update conversation title:", err);
        }
      });
    }

    // 6. Return kedua messages (dengan content asli, bukan encrypted)
    return NextResponse.json(
      {
        userMessage: {
          id: userMessage.id,
          role: userMessage.role,
          content: trimmedContent, // Return original, bukan encrypted
          createdAt: userMessage.createdAt,
        },
        aiMessage: {
          id: aiMessage.id,
          role: aiMessage.role,
          content: aiResponse.aiReply, // Return original, bukan encrypted
          riskFlag: aiMessage.riskFlag,
          createdAt: aiMessage.createdAt,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Create message error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan. Coba lagi nanti ya." },
      { status: 500 }
    );
  }
}
