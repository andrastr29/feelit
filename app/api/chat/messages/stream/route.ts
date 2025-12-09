import { NextRequest } from "next/server";
import prisma from "@/lib/prisma";
import { generateVentReplyStream, detectRiskKeywords, generateConversationTitle } from "@/lib/ai-listener";
import { checkRateLimitForUser, RATE_LIMIT_ERROR_MESSAGE } from "@/lib/rate-limit";
import { encrypt, safeDecrypt } from "@/lib/encryption";
import { RiskFlag } from "@prisma/client";

/**
 * POST /api/chat/messages/stream
 * Kirim pesan baru dan dapatkan balasan AI dalam mode streaming (SSE)
 * Body: { conversationId, userId, content }
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { conversationId, userId, content } = body;

    // Validasi parameter
    if (!conversationId || !userId || !content) {
      return new Response(
        JSON.stringify({ error: "conversationId, userId, dan content wajib diisi." }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    // Validasi content tidak kosong
    const trimmedContent = content.trim();
    if (!trimmedContent) {
      return new Response(
        JSON.stringify({ error: "Boleh tulis sedikit dulu ya :)" }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    // Cari conversation dan verifikasi ownership
    const conversation = await prisma.conversation.findUnique({
      where: { id: conversationId },
    });

    if (!conversation) {
      return new Response(
        JSON.stringify({ error: "Conversation tidak ditemukan." }),
        { status: 404, headers: { "Content-Type": "application/json" } }
      );
    }

    if (conversation.userId !== userId) {
      return new Response(
        JSON.stringify({ error: "Kamu tidak punya akses ke conversation ini." }),
        { status: 403, headers: { "Content-Type": "application/json" } }
      );
    }

    // Rate limit check - SEBELUM memanggil AI
    const rateLimitResult = await checkRateLimitForUser(userId);
    if (!rateLimitResult.allowed) {
      return new Response(
        JSON.stringify({ error: RATE_LIMIT_ERROR_MESSAGE }),
        { status: 429, headers: { "Content-Type": "application/json" } }
      );
    }

    // Ambil profil user untuk konteks AI dan setting privasi
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { gender: true, ageGroup: true, allowTraining: true },
    });

    // Ambil conversation history untuk konteks AI (max 10 pesan terakhir)
    const previousMessages = await prisma.message.findMany({
      where: { conversationId },
      orderBy: { createdAt: "asc" },
      take: 10,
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

    // Deteksi risk flag dari keyword (backup detection)
    const keywordRisk = detectRiskKeywords(trimmedContent);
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

    // 1. Simpan message dari user
    // Encrypt content jika user pilih privasi (allowTraining = false atau null)
    const shouldEncrypt = user?.allowTraining !== true;
    const contentToStore = shouldEncrypt ? encrypt(trimmedContent) : trimmedContent;

    const userMessage = await prisma.message.create({
      data: {
        conversationId,
        role: "USER",
        content: contentToStore,
        riskFlag: mapRiskFlag(keywordRisk),
      },
    });

    // 2. Buat placeholder AI message (akan di-update setelah stream selesai)
    const aiMessage = await prisma.message.create({
      data: {
        conversationId,
        role: "AI",
        content: "", // akan di-update setelah stream selesai
        riskFlag: "NONE",
      },
    });

    // 3. Create streaming response
    const encoder = new TextEncoder();
    let fullResponse = "";

    const stream = new ReadableStream({
      async start(controller) {
        try {
          // Send initial metadata
          const initData = JSON.stringify({
            type: "init",
            userMessageId: userMessage.id,
            aiMessageId: aiMessage.id,
          });
          controller.enqueue(encoder.encode(`data: ${initData}\n\n`));

          // Stream AI response with conversation history
          const aiStream = generateVentReplyStream({
            text: trimmedContent,
            mood: conversation.mood,
            gender: user?.gender ?? null,
            ageGroup: user?.ageGroup ?? null,
            conversationHistory,
          });

          for await (const chunk of aiStream) {
            fullResponse += chunk;
            const chunkData = JSON.stringify({
              type: "chunk",
              content: chunk,
            });
            controller.enqueue(encoder.encode(`data: ${chunkData}\n\n`));
          }

          // Update AI message dengan full response (encrypt if needed)
          const aiContentToStore = shouldEncrypt ? encrypt(fullResponse) : fullResponse;
          
          await prisma.message.update({
            where: { id: aiMessage.id },
            data: { 
              content: aiContentToStore,
              riskFlag: mapRiskFlag(keywordRisk), // gunakan risk dari keyword detection
            },
          });

          // Update conversation updatedAt
          await prisma.conversation.update({
            where: { id: conversationId },
            data: { updatedAt: new Date() },
          });

          // Auto-generate title jika ini pesan pertama dan belum ada title
          if (!conversation.title && conversationHistory.length === 0) {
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

          // Send done event
          const doneData = JSON.stringify({
            type: "done",
            fullContent: fullResponse,
            riskFlag: keywordRisk,
          });
          controller.enqueue(encoder.encode(`data: ${doneData}\n\n`));

          controller.close();
        } catch (error) {
          console.error("[stream] Error:", error);
          
          // Fallback response
          const fallbackText = "Terima kasih sudah mau berbagi ceritamu. Aku mendengarkan dan aku tahu ini mungkin tidak mudah untukmu.";
          
          // Update AI message dengan fallback
          await prisma.message.update({
            where: { id: aiMessage.id },
            data: { content: fallbackText },
          });

          const errorData = JSON.stringify({
            type: "error",
            message: "Terjadi kesalahan, tapi aku tetap di sini untukmu.",
            fallbackContent: fallbackText,
          });
          controller.enqueue(encoder.encode(`data: ${errorData}\n\n`));
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        "Connection": "keep-alive",
      },
    });
  } catch (error) {
    console.error("Stream message error:", error);
    return new Response(
      JSON.stringify({ error: "Terjadi kesalahan. Coba lagi nanti ya." }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
}
