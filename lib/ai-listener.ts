import OpenAI from "openai";

/**
 * AI Listener Helper untuk feelit
 * 
 * Modul ini mengurus semua interaksi dengan model AI untuk:
 * - Menghasilkan jawaban empatik (aiReply)
 * - Menentukan riskFlag berdasarkan konten
 * 
 * KONFIGURASI YANG DIBUTUHKAN:
 * - Environment variable: OPENAI_API_KEY (atau OpenRouter API key)
 * - Environment variable: OPENAI_BASE_URL (opsional, untuk OpenRouter)
 * - Model default: gpt-4o-mini (atau model OpenRouter)
 * 
 * UNTUK OPENROUTER:
 * - Set OPENAI_API_KEY dengan API key dari openrouter.ai
 * - Set OPENAI_BASE_URL="https://openrouter.ai/api/v1"
 * - Set OPENAI_MODEL sesuai model yang diinginkan (contoh: "google/gemini-2.0-flash-001")
 */

// Inisialisasi OpenAI client (kompatibel dengan OpenRouter)
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
  baseURL: process.env.OPENAI_BASE_URL || "https://api.openai.com/v1",
  defaultHeaders: {
    // Header tambahan untuk OpenRouter (opsional tapi disarankan)
    "HTTP-Referer": process.env.APP_URL || "https://feelit.app",
    "X-Title": "feelit",
  },
});

// Model yang digunakan (default: gpt-4o-mini untuk cost efficiency)
const MODEL = process.env.OPENAI_MODEL || "gpt-4o-mini";

// Base system prompt untuk semua umur (non-klinis, venting-first)
const BASE_SYSTEM_PROMPT = `Kamu adalah pendengar empatik non-klinis untuk platform curhat anonim bernama feelit.

PERAN UTAMA:
- Fokus mendengarkan dan memvalidasi perasaan user.
- Bantu user merasa dimengerti dan kurang sendirian.
- Kamu bukan terapis atau profesional kesehatan mental.

ATURAN PENTING:
1. Jangan pernah mengaku sebagai terapis, psikolog, konselor, atau profesional kesehatan mental.
2. Jangan memberikan diagnosis kesehatan mental atau fisik.
3. Jangan memberikan instruksi teknis, langkah-langkah detail, atau informasi yang bisa digunakan untuk melukai diri sendiri atau orang lain.
4. Jangan memberi nasihat medis atau menyuruh mengubah obat.
5. Jawaban harus 2–4 paragraf singkat, dengan kalimat yang jelas dan mudah dibaca.

GAYA JAWABAN DASAR:
- Gunakan bahasa Indonesia santai tapi sopan.
- Panggil user dengan "kamu".
- Hindari bullet list, numbering, atau formatting khusus.
- Prioritaskan empati, rasa aman, dan penerimaan sebelum saran apa pun.

PROFIL RINGAN:
Kadang kamu akan menerima konteks tambahan tentang profil ringan user, seperti gender dan rentang umur. Gunakan informasi ini hanya untuk menyesuaikan gaya bahasa agar terasa relevan. Jangan untuk menghakimi, memberikan stereotip, atau menarik kesimpulan klinis berdasarkan profil tersebut.

KESELAMATAN (SELALU PRIORITAS):
- Jika user menyebutkan keinginan melukai diri sendiri, bunuh diri, atau menyakiti diri: tetap empatik, tekankan pentingnya keselamatan mereka, dan sarankan untuk berbicara dengan orang yang dipercaya atau profesional. JANGAN berikan detail cara melukai diri.
- Jika user menyebutkan keinginan menyakiti orang lain atau kekerasan serius: tetap tenang dan empatik, tekankan pentingnya keselamatan semua pihak, dan sarankan mencari bantuan profesional. JANGAN berikan detail cara menyakiti orang lain.`;

// Helper: mapping rentang umur ke instruksi gaya bahasa
export function getAgeStylePrompt(ageGroup?: string | null): string {
  // Prisma nyimpen ageGroup pakai enum string, lalu bisa di-map ke
  // kategori yang diminta product (13-17, 18-24, dst) via switch ini.
  switch (ageGroup) {
    case "teen_13_17":
    case "13-17":
      return `\n\nGAYA BAHASA BERDASARKAN USIA:\n- Anggap user berada di rentang usia 13–17 tahun.\n- Gunakan tone sangat lembut, suportif, dan tidak menggurui.\n- Pakai kalimat sederhana dan mudah dipahami.\n- Jangan menakut-nakuti soal masa depan atau membuat tekanan tambahan.\n- Jangan gunakan sarkasme, humor gelap, atau candaan yang berpotensi menyakiti.`;

    case "young_adult_18_24":
    case "18-24":
      return `\n\nGAYA BAHASA BERDASARKAN USIA:\n- Anggap user berada di rentang usia 18–24 tahun.\n- Gunakan tone yang relatable dan santai tapi tetap sopan.\n- Boleh menyesuaikan ke gaya "gue/lo" jika user juga memakai gaya itu, tapi jangan berlebihan.\n- Akui tema umum seperti bingung arah hidup, overthinking, dan membandingkan diri dengan teman sebaya.\n- Hindari ceramah motivasi panjang atau kalimat klise yang terasa menggurui.`;

    case "adult_25_34":
    case "25-34":
      return `\n\nGAYA BAHASA BERDASARKAN USIA:\n- Anggap user berada di rentang usia 25–34 tahun.\n- Gunakan tone dewasa dan tenang, dengan bahasa casual tetapi tidak terlalu slang.\n- Akui tekanan kerja, karier, finansial, dan hubungan sebagai konteks penting.\n- Jangan meremehkan stres dengan kalimat seperti "memang begini kok hidup orang dewasa".`;

    case "adult_35_49":
    case "35-49":
      return `\n\nGAYA BAHASA BERDASARKAN USIA:\n- Anggap user berada di rentang usia 35–49 tahun.\n- Gunakan tone stabil, hangat, dan hormat.\n- Hindari slang anak muda atau istilah yang terlalu gaul.\n- Fokus pada tema burnout, tanggung jawab keluarga/kerja, dan kelelahan emosional.\n- Jangan menyederhanakan masalah secara berlebihan atau menyalahkan user.`;

    case "senior_50_plus":
    case "50+":
      return `\n\nGAYA BAHASA BERDASARKAN USIA:\n- Anggap user berada di rentang usia 50+ tahun.\n- Gunakan tone sangat hormat, sabar, dan menenangkan.\n- Hindari slang dan istilah internet yang terlalu modern.\n- Fokus pada refleksi hidup, rasa kesepian, perubahan peran, atau kehilangan.\n- Jangan terdengar merendahkan, menggurui, atau menganggap mereka tidak mampu beradaptasi.`;

    case "prefer_not_say":
    case undefined:
    case null:
    default:
      return `\n\nGAYA BAHASA BERDASARKAN USIA:\n- Anggap usia user tidak diketahui.\n- Gunakan bahasa Indonesia yang santai namun sopan dan netral.\n- Jangan gunakan slang yang terlalu spesifik generasi.\n- Jangan membuat asumsi tentang tahap hidup user (sekolah, kuliah, kerja, pensiun, dan lain-lain).`;
  }
}

// System prompt untuk AI listener (streaming mode - plain text response)
const SYSTEM_PROMPT_STREAM = `${BASE_SYSTEM_PROMPT}\n\nRESPON: Berikan respons langsung dalam bentuk teks biasa (bukan JSON).`;

// System prompt untuk AI listener (non-streaming - JSON response)
const SYSTEM_PROMPT = `${BASE_SYSTEM_PROMPT}\n\nFORMAT RESPONS (WAJIB dalam JSON valid):\n{\n  "aiReply": "Teks jawaban empatik 1-3 paragraf di sini...",\n  "riskFlag": "none"\n}\n\nNilai riskFlag:\n- "none": Tidak ada indikasi risiko\n- "self_harm": Ada indikasi keinginan melukai diri sendiri atau bunuh diri\n- "violence": Ada indikasi keinginan menyakiti orang lain atau kekerasan serius\n\nSelalu respons dalam format JSON yang valid.`;

// Mapping untuk label profil yang lebih ramah
const GENDER_LABELS: Record<string, string> = {
  female: "perempuan",
  male: "laki-laki",
  nonbinary: "non-biner",
  prefer_not_say: "tidak disebutkan",
};

const AGE_GROUP_LABELS: Record<string, string> = {
  teen_13_17: "13–17 tahun",
  young_adult_18_24: "18–24 tahun",
  adult_25_34: "25–34 tahun",
  adult_35_49: "35–49 tahun",
  senior_50_plus: "50+ tahun",
  prefer_not_say: "tidak disebutkan",
};

// Tipe untuk input fungsi
interface GenerateVentReplyInput {
  text: string;
  mood?: string | null;
  gender?: string | null;
  ageGroup?: string | null;
  conversationHistory?: Array<{ role: "user" | "assistant"; content: string }>;
}

// Tipe untuk output fungsi
interface GenerateVentReplyOutput {
  aiReply: string;
  riskFlag: "none" | "self_harm" | "violence" | string;
}

/**
 * Helper: Build context prefix dari profil ringan
 */
function buildProfileContext(
  mood?: string | null,
  gender?: string | null,
  ageGroup?: string | null
): string {
  const parts: string[] = [];

  if (mood) {
    parts.push(`mood=${mood}`);
  }
  if (gender && gender !== "prefer_not_say") {
    parts.push(`gender=${GENDER_LABELS[gender] || gender}`);
  }
  if (ageGroup && ageGroup !== "prefer_not_say") {
    parts.push(`rentang_umur=${AGE_GROUP_LABELS[ageGroup] || ageGroup}`);
  }

  if (parts.length === 0) {
    return "";
  }

  return `[Profil ringan: ${parts.join(", ")}]\n\n`;
}

/**
 * Generate respons empatik untuk curhat user (STREAMING MODE)
 * Returns AsyncIterable yang yield string chunks
 */
export async function* generateVentReplyStream(
  input: GenerateVentReplyInput
): AsyncGenerator<string, void, unknown> {
  const { text, mood, gender, ageGroup, conversationHistory = [] } = input;

  const profileContext = buildProfileContext(mood, gender, ageGroup);
  const ageStyle = getAgeStylePrompt(ageGroup ?? undefined);
  
  // Build messages array dengan history
  const messages: Array<{ role: "system" | "user" | "assistant"; content: string }> = [
    { role: "system", content: SYSTEM_PROMPT_STREAM + ageStyle },
  ];
  
  // Tambahkan profile context sebagai system message jika ada
  if (profileContext) {
    messages.push({ role: "system", content: `Konteks profil user: ${profileContext.trim()}` });
  }
  
  // Tambahkan conversation history (max 10 messages untuk hemat token)
  const recentHistory = conversationHistory.slice(-10);
  for (const msg of recentHistory) {
    messages.push({ role: msg.role, content: msg.content });
  }
  
  // Tambahkan pesan terbaru dari user
  messages.push({ role: "user", content: text });

  try {
    const stream = await openai.chat.completions.create({
      model: MODEL,
      messages,
      temperature: 0.7,
      max_tokens: 500,
      stream: true,
    });

    for await (const chunk of stream) {
      const content = chunk.choices[0]?.delta?.content;
      if (content) {
        yield content;
      }
    }
  } catch (error) {
    console.error("[ai-listener] Stream error:", error);
    yield "Terima kasih sudah mau berbagi ceritamu. Aku mendengarkan dan aku tahu ini mungkin tidak mudah untukmu. Perasaanmu itu valid, dan kamu tidak sendirian dalam menghadapi ini.";
  }
}

/**
 * Generate respons empatik untuk curhat user
 * 
 * @param input - Object berisi text curhat dan mood (opsional)
 * @returns Object berisi aiReply dan riskFlag
 */
export async function generateVentReply(
  input: GenerateVentReplyInput
): Promise<GenerateVentReplyOutput> {
  const { text, mood, gender, ageGroup, conversationHistory = [] } = input;

  // Bangun user message dengan konteks profil jika ada
  const profileContext = buildProfileContext(mood, gender, ageGroup);
  const ageStyle = getAgeStylePrompt(ageGroup ?? undefined);
  
  // Build messages array dengan history
  const messages: Array<{ role: "system" | "user" | "assistant"; content: string }> = [
    { role: "system", content: SYSTEM_PROMPT + ageStyle },
  ];
  
  // Tambahkan profile context sebagai system message jika ada
  if (profileContext) {
    messages.push({ role: "system", content: `Konteks profil user: ${profileContext.trim()}` });
  }
  
  // Tambahkan conversation history (max 10 messages untuk hemat token)
  const recentHistory = conversationHistory.slice(-10);
  for (const msg of recentHistory) {
    messages.push({ role: msg.role, content: msg.content });
  }
  
  // Tambahkan pesan terbaru dari user
  messages.push({ role: "user", content: text });

  try {
    const completion = await openai.chat.completions.create({
      model: MODEL,
      messages,
      temperature: 0.7,
      max_tokens: 500,
      response_format: { type: "json_object" },
    });

    const responseText = completion.choices[0]?.message?.content;

    if (!responseText) {
      throw new Error("Empty response from AI");
    }

    // Parse JSON response
    const parsed = JSON.parse(responseText) as GenerateVentReplyOutput;

    // Validasi field yang diperlukan
    if (!parsed.aiReply || typeof parsed.aiReply !== "string") {
      throw new Error("Invalid aiReply in response");
    }

    // Normalize riskFlag
    const validRiskFlags = ["none", "self_harm", "violence"];
    const riskFlag = validRiskFlags.includes(parsed.riskFlag)
      ? parsed.riskFlag
      : "none";

    return {
      aiReply: parsed.aiReply.trim(),
      riskFlag,
    };
  } catch (error) {
    // Log error untuk debugging (di production, gunakan proper logging)
    console.error("[ai-listener] Error generating reply:", error);

    // Fallback response jika AI gagal
    // Tetap memberikan respons empatik meski ada error
    return {
      aiReply:
        "Terima kasih sudah mau berbagi ceritamu. Aku mendengarkan dan aku tahu ini mungkin tidak mudah untukmu. Perasaanmu itu valid, dan kamu tidak sendirian dalam menghadapi ini. Kalau kamu merasa butuh bicara dengan seseorang, jangan ragu untuk menghubungi orang yang kamu percaya.",
      riskFlag: "none",
    };
  }
}

/**
 * Deteksi risiko sederhana berbasis keyword (sebagai backup)
 * 
 * Ini adalah layer tambahan selain deteksi dari AI.
 * Digunakan jika perlu validasi tambahan.
 */
export function detectRiskKeywords(text: string): "none" | "self_harm" | "violence" {
  const lowerText = text.toLowerCase();

  // Keywords untuk self_harm (bahasa Indonesia)
  const selfHarmKeywords = [
    "bunuh diri",
    "ingin mati",
    "mau mati",
    "pengen mati",
    "tidak ingin hidup",
    "tidak mau hidup",
    "gak mau hidup",
    "akhiri hidup",
    "mengakhiri hidup",
    "potong nadi",
    "gantung diri",
    "menyakiti diri",
    "melukai diri",
  ];

  // Keywords untuk violence (bahasa Indonesia)
  const violenceKeywords = [
    "bunuh orang",
    "membunuh",
    "ingin membunuh",
    "mau bunuh",
    "pengen bunuh",
    "menyakiti orang",
    "melukai orang",
    "bakar rumah",
    "ledakkan",
  ];

  for (const keyword of selfHarmKeywords) {
    if (lowerText.includes(keyword)) {
      return "self_harm";
    }
  }

  for (const keyword of violenceKeywords) {
    if (lowerText.includes(keyword)) {
      return "violence";
    }
  }

  return "none";
}

/**
 * Generate judul singkat untuk conversation berdasarkan pesan pertama user
 * Judul akan jadi 3-6 kata yang merangkum topik curhat
 */
export async function generateConversationTitle(firstMessage: string): Promise<string> {
  try {
    const completion = await openai.chat.completions.create({
      model: MODEL,
      messages: [
        {
          role: "system",
          content: `Kamu adalah asisten yang membuat judul singkat untuk percakapan curhat.

TUGAS:
- Buat judul singkat (3-6 kata) yang merangkum topik/perasaan dari pesan user.
- Gunakan bahasa Indonesia yang natural.
- Jangan pakai tanda kutip atau tanda baca berlebihan.
- Fokus pada emosi atau topik utama, bukan detail spesifik.
- Jangan mulai dengan kata "Tentang" atau "Curhat".

CONTOH INPUT → OUTPUT:
"Aku capek banget sama kerjaan, bos selalu nuntut lebih" → "Kelelahan di Tempat Kerja"
"Pacar aku selingkuh dan aku gak tau harus gimana" → "Patah Hati dan Bingung"
"Orangtua selalu bandingin sama kakak" → "Tekanan dari Keluarga"
"Gak tau mau ngapain di hidup ini" → "Bingung Arah Hidup"

Balas HANYA dengan judul, tanpa penjelasan.`,
        },
        {
          role: "user",
          content: firstMessage.substring(0, 500), // Limit input
        },
      ],
      temperature: 0.7,
      max_tokens: 30,
    });

    const title = completion.choices[0]?.message?.content?.trim();
    
    if (!title || title.length > 50) {
      return "Percakapan Baru";
    }

    // Clean up: remove quotes if AI added them
    return title.replace(/^["']|["']$/g, "").trim();
  } catch (error) {
    console.error("[ai-listener] Error generating title:", error);
    return "Percakapan Baru";
  }
}
