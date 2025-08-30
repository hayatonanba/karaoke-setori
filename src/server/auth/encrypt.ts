// src/server/crypto/encrypt.ts
import { createDecipheriv, createCipheriv, randomBytes } from "crypto";
import { env } from "../../../env";

// AES-256-GCM で暗号化/復号。ciphertext = iv + tag + enc
const KEY = Buffer.from(env.APP_ENC_KEY_B64, "base64");

export function encryptToB64(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", KEY, iv);
  const enc = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, enc]).toString("base64");
}

export function decryptFromB64(b64: string): string {
  const buf = Buffer.from(b64, "base64");
  const iv = buf.subarray(0, 12);
  const tag = buf.subarray(12, 28);
  const enc = buf.subarray(28);
  const decipher = createDecipheriv("aes-256-gcm", KEY, iv);
  decipher.setAuthTag(tag);
  const plain = Buffer.concat([decipher.update(enc), decipher.final()]);
  return plain.toString("utf8");
}
