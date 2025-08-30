// src/server/apple/devToken.ts
import jwt from "jsonwebtoken";
import { env } from "../../../env";

export function signDevToken(): string {
  // Apple Private Key の改行 \n エスケープ対応
  const privateKey = env.APPLE_PRIVATE_KEY.replace(/\\n/g, "\n");
  return jwt.sign(
    {
      iss: env.APPLE_TEAM_ID,
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + 60 * 60, // 1h
      aud: "music",
    },
    privateKey,
    { algorithm: "ES256", keyid: env.APPLE_KEY_ID }
  );
}