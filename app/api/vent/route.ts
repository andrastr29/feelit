import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import prisma from "@/lib/prisma";
import { generateVentReply, detectRiskKeywords } from "@/lib/ai-listener";

/**
 * POST /api/vent
 * 
 * Endpoint untuk menerima curhat, memanggil AI, dan menyimpan ke database.
 * 
 * Request body:
 * {
 *   mood: string | null,
 *   text: string,
 *   allowTraining: boolean
 * }
 * 
 * Response:
 * { aiReply: string }
 */

// Konstanta validasi
const MIN_TEXT_LENGTH = 10;
const MAX_TEXT_LENGTH = 2000; // TODO: Pastikan kolom `text` di DB sudah TEXT, bukan VARCHAR(191)

// Mood yang valid (used for type derivation)
// eslint-disable-next-line @typescript-eslint/no-unused-vars
const VALID_MOODS = ["marah", "sedih", "cemas", "lelah", "campur"] as const;
type ValidMood = (typeof VALID_MOODS)[number];

// Secret untuk hashing IP (sebaiknya dari environment variable)
const IP_HASH_SECRET = process.env.IP_HASH_SECRET || "feelit-default-secret-change-me";

/**
 * Normalisasi mood ke nilai yang valid
 */
function normalizeMood(mood: string | null | undefined): string {
  if (!mood || typeof mood !== "string") {
    return "campur"; // default jika kosong
  }

  const normalized = mood.toLowerCase().trim();
  
  // Mapping variasi umum
  const moodMapping: Record<string, ValidMood> = {
    "marah": "marah",
    "sedih": "sedih",
    "cemas": "cemas",
    "lelah": "lelah",
    "campur": "campur",
    "campur aduk": "campur",
    "bingung": "campur",
    "galau": "campur",
  };

  return moodMapping[normalized] || "campur";
}

/**
 * Hash IP address dengan SHA-256 + secret
 * Tidak bisa di-reverse, tapi konsisten untuk IP yang sama
 */
function hashIpAddress(ip: string | null): string | null {
  if (!ip) return null;
  
  return crypto
    .createHmac("sha256", IP_HASH_SECRET)
    .update(ip)
    .digest("hex")
    .substring(0, 32); // Potong jadi 32 karakter untuk hemat storage
}

/**
 * Ekstrak IP dari request (support proxy/load balancer)
 */
function getClientIp(req: NextRequest): string | null {
  // Coba ambil dari header (jika di belakang proxy/load balancer)
  const forwardedFor = req.headers.get("x-forwarded-for");
  if (forwardedFor) {
    // x-forwarded-for bisa berisi multiple IP, ambil yang pertama
    return forwardedFor.split(",")[0].trim();
  }

  const realIp = req.headers.get("x-real-ip");
  if (realIp) {
    return realIp.trim();
  }

  // Fallback: tidak ada IP yang bisa diambil
  return null;
}

// Tipe untuk request body
interface VentRequestBody {
  mood?: string | null;
  text?: string;
  allowTraining?: boolean;
}

export async function POST(req: NextRequest) {
  try {
    // 1. Parse body JSON
    let body: VentRequestBody;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json(
        { error: "Format request tidak valid." },
        { status: 400 }
      );
    }

    const { mood, text, allowTraining } = body;

    // 2. Validasi input
    // 2a. text wajib dan harus string
    if (!text || typeof text !== "string") {
      return NextResponse.json(
        { error: "Curhatanmu belum diisi." },
        { status: 400 }
      );
    }

    const trimmedText = text.trim();

    // 2b. Panjang minimal
    if (trimmedText.length < MIN_TEXT_LENGTH) {
      return NextResponse.json(
        { error: `Curhatanmu terlalu pendek. Minimal ${MIN_TEXT_LENGTH} karakter, ya.` },
        { status: 400 }
      );
    }

    // 2c. Panjang maksimal
    if (trimmedText.length > MAX_TEXT_LENGTH) {
      return NextResponse.json(
        { error: `Curhatanmu terlalu panjang. Maksimal ${MAX_TEXT_LENGTH} karakter, ya.` },
        { status: 400 }
      );
    }

    // 2d. allowTraining wajib boolean
    if (typeof allowTraining !== "boolean") {
      return NextResponse.json(
        { error: "Input tidak valid." },
        { status: 400 }
      );
    }

    // 3. Normalisasi mood
    const normalizedMood = normalizeMood(mood);

    // 4. Hash IP address
    const clientIp = getClientIp(req);
    const ipHash = hashIpAddress(clientIp);

    // 5. Panggil AI untuk generate reply
    const { aiReply, riskFlag: aiRiskFlag } = await generateVentReply({
      text: trimmedText,
      mood: normalizedMood,
    });

    // 5b. Double-check dengan keyword detection (layer tambahan)
    const keywordRiskFlag = detectRiskKeywords(trimmedText);
    
    // Gunakan risk flag yang lebih "serius" antara AI dan keyword detection
    let finalRiskFlag = aiRiskFlag;
    if (keywordRiskFlag !== "none" && aiRiskFlag === "none") {
      finalRiskFlag = keywordRiskFlag;
    }

    // 6. Simpan ke database via Prisma
    await prisma.ventSession.create({
      data: {
        mood: normalizedMood,
        text: trimmedText,
        aiReply: aiReply,
        allowTraining: allowTraining,
        riskFlag: finalRiskFlag,
        ipHash: ipHash,
      },
    });

    // 7. Return response sukses
    return NextResponse.json({ aiReply }, { status: 200 });

  } catch (error) {
    // Log error untuk debugging (di production, gunakan proper logging service)
    console.error("[POST /api/vent] Error:", error);

    // Return error umum tanpa detail teknis
    return NextResponse.json(
      { error: "Terjadi kesalahan di server. Coba beberapa saat lagi, ya." },
      { status: 500 }
    );
  }
}
