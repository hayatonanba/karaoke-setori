// src/app/api/auth/apple/status/route.ts
import "server-only";
import { findAppleLink } from "@/server/db/appleLinks";
import { cookies } from "next/headers";

export const runtime = "nodejs";
// BUGFIX/IMPROVEMENT: ステータスは毎回最新を返すべきなので再検証不要に設定
export const revalidate = 0;

export async function GET() {
  const deviceId = (await cookies()).get("device_id")?.value;
  if (!deviceId) return Response.json({ linked: false });

  const link = await findAppleLink(deviceId);
  return Response.json({ linked: !!link, storefront: link?.storefront });
}
