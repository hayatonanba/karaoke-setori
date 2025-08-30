// src/app/api/auth/apple/link/route.ts
import "server-only";
import { z } from "zod";
// BUGFIX: import path was wrong (crypto/encrypt -> auth/encrypt). This caused runtime module-not-found
// and prevented storing the encrypted Music User Token. Fixed to point at the actual file.
import { encryptToB64 } from "@/server/auth/encrypt";
import { upsertAppleLink } from "@/server/db/appleLinks";
import { serializeDeviceCookie } from "@/server/auth/deviceCookie";
import { cookies } from "next/headers";
import { env } from "../../../../../../env";
import { randomUUID } from "crypto";

export const runtime = "nodejs";

const Body = z.object({
  token: z.string(),                 // Music User Token（クライアントのMusicKit.authorize()で取得）
  storefront: z.string().default(env.DEFAULT_STOREFRONT),
});

export async function POST(req: Request) {
  const { token, storefront } = Body.parse(await req.json());

  let deviceId = (await cookies()).get("device_id")?.value;
  if (!deviceId) {
    // BUGFIX: previously used global crypto.randomUUID() without import which can fail type-checking.
    // Use Node's crypto.randomUUID explicitly.
    deviceId = randomUUID();
  }

  const userTokenEnc = encryptToB64(token);
  await upsertAppleLink({ deviceId, storefront, userTokenEnc });

  const headers = new Headers();
  if (!(await cookies()).get("device_id")?.value) {
    headers.append("Set-Cookie", serializeDeviceCookie(deviceId));
  }
  return new Response(null, { status: 204, headers });
}
