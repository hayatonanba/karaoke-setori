//src/env.ts
import { createEnv } from "@t3-oss/env-nextjs"
import { z } from "zod"

export const env = createEnv({
  server: {
    TURSO_CONNECTION_URL: z.url(),
    TURSO_AUTH_TOKEN: z.string(),

    // ★ Apple Music / Developer Token 署名用
    APPLE_TEAM_ID: z.string(),
    APPLE_KEY_ID: z.string(),
    // p8 秘密鍵を そのまま貼る or 改行を \n エスケープして保存
    APPLE_PRIVATE_KEY: z.string(),

    // ★ 暗号化用 32byte を Base64化して入れる（AES-256-GCM）
    APP_ENC_KEY_B64: z.string(),

    // 既定ストアフロント（日本）
    DEFAULT_STOREFRONT: z.string().default("jp"),
  },
  client: {},
  runtimeEnv: {
    TURSO_CONNECTION_URL: process.env.TURSO_CONNECTION_URL,
    TURSO_AUTH_TOKEN: process.env.TURSO_AUTH_TOKEN,

    APPLE_TEAM_ID: process.env.APPLE_TEAM_ID,
    APPLE_KEY_ID: process.env.APPLE_KEY_ID,
    APPLE_PRIVATE_KEY: process.env.APPLE_PRIVATE_KEY,

    APP_ENC_KEY_B64: process.env.APP_ENC_KEY_B64,
    DEFAULT_STOREFRONT: process.env.DEFAULT_STOREFRONT ?? "jp",
  }
})