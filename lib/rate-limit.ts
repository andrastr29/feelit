import prisma from "@/lib/prisma";

// Rate limit constants
const MIN_INTERVAL_MS = 10_000; // 10 detik minimal jeda antar request
const MAX_REQUESTS_PER_HOUR = 60; // 60 request per jam per user

// Error message untuk rate limit
export const RATE_LIMIT_ERROR_MESSAGE =
  "Untuk sekarang kamu sudah cukup banyak curhat dalam waktu dekat. Coba kasih jeda sebentar dulu ya :)";

interface RateLimitResult {
  allowed: boolean;
  reason?: "too_fast" | "hourly_limit";
}

/**
 * Check rate limit untuk user berdasarkan data Message yang sudah ada.
 * Menggunakan Conversation -> userId untuk mengecek pesan milik user.
 *
 * Aturan:
 * 1. Minimal 10 detik jeda antar pesan USER
 * 2. Maksimal 60 pesan USER per jam
 *
 * @param userId - ID user yang akan dicek
 * @returns Object dengan `allowed` boolean dan `reason` jika tidak allowed
 */
export async function checkRateLimitForUser(
  userId: string
): Promise<RateLimitResult> {
  // 1. Cek jeda minimal 10 detik dari pesan terakhir
  const lastUserMessage = await prisma.message.findFirst({
    where: {
      role: "USER",
      conversation: {
        userId: userId,
      },
    },
    orderBy: { createdAt: "desc" },
    select: { createdAt: true },
  });

  if (lastUserMessage) {
    const timeSinceLastMessage = Date.now() - lastUserMessage.createdAt.getTime();
    if (timeSinceLastMessage < MIN_INTERVAL_MS) {
      return { allowed: false, reason: "too_fast" };
    }
  }

  // 2. Cek batas 60 request per jam
  const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
  const recentMessageCount = await prisma.message.count({
    where: {
      role: "USER",
      createdAt: { gte: oneHourAgo },
      conversation: {
        userId: userId,
      },
    },
  });

  if (recentMessageCount >= MAX_REQUESTS_PER_HOUR) {
    return { allowed: false, reason: "hourly_limit" };
  }

  return { allowed: true };
}
