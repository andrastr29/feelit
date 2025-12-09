import { createCipheriv, createDecipheriv, randomBytes } from "crypto";

/**
 * Encryption Helper untuk feelit
 * 
 * Menggunakan AES-256-GCM untuk encrypt data sensitif.
 * Data yang di-encrypt: Message.content dan Post.content ketika allowTraining = false
 * 
 * Format encrypted string: iv:authTag:ciphertext (semua dalam hex)
 * - iv: 12 bytes initialization vector (random per encryption)
 * - authTag: 16 bytes authentication tag (integrity check)
 * - ciphertext: encrypted data
 */

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 12; // 96 bits recommended for GCM
const AUTH_TAG_LENGTH = 16; // 128 bits

/**
 * Get encryption key dari environment variable.
 * Key harus 32 bytes (256 bits) dalam hex format (64 characters).
 */
function getEncryptionKey(): Buffer {
  const key = process.env.ENCRYPTION_KEY;
  
  if (!key) {
    throw new Error("ENCRYPTION_KEY environment variable is not set");
  }
  
  // Key harus 64 hex characters (32 bytes)
  if (key.length !== 64) {
    throw new Error("ENCRYPTION_KEY must be 64 hex characters (32 bytes)");
  }
  
  return Buffer.from(key, "hex");
}

/**
 * Encrypt plaintext string.
 * Returns format: iv:authTag:ciphertext (hex encoded)
 * 
 * @param plaintext - Text to encrypt
 * @returns Encrypted string in format iv:authTag:ciphertext
 */
export function encrypt(plaintext: string): string {
  const key = getEncryptionKey();
  const iv = randomBytes(IV_LENGTH);
  
  const cipher = createCipheriv(ALGORITHM, key, iv, {
    authTagLength: AUTH_TAG_LENGTH,
  });
  
  let ciphertext = cipher.update(plaintext, "utf8", "hex");
  ciphertext += cipher.final("hex");
  
  const authTag = cipher.getAuthTag();
  
  // Format: iv:authTag:ciphertext
  return `${iv.toString("hex")}:${authTag.toString("hex")}:${ciphertext}`;
}

/**
 * Decrypt encrypted string.
 * Expects format: iv:authTag:ciphertext (hex encoded)
 * 
 * @param encryptedData - Encrypted string from encrypt()
 * @returns Decrypted plaintext
 */
export function decrypt(encryptedData: string): string {
  const key = getEncryptionKey();
  
  const parts = encryptedData.split(":");
  if (parts.length !== 3) {
    throw new Error("Invalid encrypted data format");
  }
  
  const [ivHex, authTagHex, ciphertext] = parts;
  
  const iv = Buffer.from(ivHex, "hex");
  const authTag = Buffer.from(authTagHex, "hex");
  
  const decipher = createDecipheriv(ALGORITHM, key, iv, {
    authTagLength: AUTH_TAG_LENGTH,
  });
  
  decipher.setAuthTag(authTag);
  
  let plaintext = decipher.update(ciphertext, "hex", "utf8");
  plaintext += decipher.final("utf8");
  
  return plaintext;
}

/**
 * Check if a string looks like encrypted data (has our format).
 * Useful untuk backward compatibility dengan data lama yang belum di-encrypt.
 * 
 * @param data - String to check
 * @returns true if data looks like our encrypted format
 */
export function isEncrypted(data: string): boolean {
  // Format: iv(24 hex):authTag(32 hex):ciphertext
  const pattern = /^[a-f0-9]{24}:[a-f0-9]{32}:[a-f0-9]+$/i;
  return pattern.test(data);
}

/**
 * Safely decrypt - returns original if not encrypted or decryption fails.
 * Useful untuk backward compatibility.
 * 
 * @param data - String that might be encrypted
 * @returns Decrypted string or original if not encrypted
 */
export function safeDecrypt(data: string): string {
  if (!isEncrypted(data)) {
    return data; // Return as-is if not encrypted
  }
  
  try {
    return decrypt(data);
  } catch (error) {
    console.error("[encryption] Failed to decrypt:", error);
    return data; // Return as-is if decryption fails
  }
}

/**
 * Generate a random encryption key (for setup purposes).
 * Run this once to generate a key, then save to .env
 * 
 * @returns 64 character hex string (32 bytes)
 */
export function generateEncryptionKey(): string {
  return randomBytes(32).toString("hex");
}
