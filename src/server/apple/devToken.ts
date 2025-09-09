// src/server/apple/devToken.ts
import { env } from "../../../env";
import { importPKCS8, SignJWT } from "jose";

function normalizePem(raw: string): string {
  // \nで一行化している場合は復元。複数行で保存しているならそのまま。
  const restored = raw.includes("\\n") ? raw.replace(/\\n/g, "\n") : raw;
  // 余計なクォート・前後空白を除去
  const trimmed = restored.trim().replace(/^"+|"+$/g, "").replace(/^'+|'+$/g, "");
  // 既に PEM ヘッダがあるならそのまま返す
  if (/BEGIN ([A-Z ]+)?PRIVATE KEY/.test(trimmed)) return trimmed;
  // ヘッダが無い場合は Base64 本文とみなして PEM にラップ
  const body = trimmed.replace(/\s+/g, "");
  const wrapped = body.replace(/(.{64})/g, "$1\n");
  return `-----BEGIN PRIVATE KEY-----\n${wrapped}\n-----END PRIVATE KEY-----`;
}

export async function signDevToken(): Promise<string> {
  const pem = normalizePem(env.APPLE_PRIVATE_KEY);

  // jose の PKCS#8 インポート（ES256に合わせる）
  const privateKey = await importPKCS8(pem, "ES256");

  const now = Math.floor(Date.now() / 1000);

  const jwt = await new SignJWT({
    iss: env.APPLE_TEAM_ID,   // payloadに入れる必要があるものはここでも良いが…
    aud: "music",             // …Appleはaud/issを「クレーム」として要求
  })
    .setProtectedHeader({ alg: "ES256", kid: env.APPLE_KEY_ID })
    .setIssuedAt(now)
    .setExpirationTime(now + 60 * 60) // 1時間
    .setIssuer(env.APPLE_TEAM_ID)
    .setAudience("music")
    .sign(privateKey);

  return jwt;
}
