// src/app/api/catalog/artists/[id]/top-songs/route.ts
import "server-only";
// BUGFIX: This file was mistakenly named "roure.ts" so Next.js never registered the route
// and the client fetch to /api/catalog/artists/:id/top-songs returned 404. Renamed to route.ts.
// Also normalized imports to use the @ alias for consistency.
import { signDevToken } from "@/server/apple/devToken";
// BUGFIX: env のエイリアス解決に失敗していたため、相対パスで正しく参照
import { env } from "../../../../../../../env";

export const runtime = "nodejs";
// キャッシュ：日次で十分（お好みで）
// Next.js requires a numeric literal here (no expressions)
export const revalidate = 86400; // 60 * 60 * 24

// Next 15 types: context.params is now a Promise<{ id: string }>
export async function GET(_req: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const token = signDevToken();
  const url = `https://api.music.apple.com/v1/catalog/${env.DEFAULT_STOREFRONT}/artists/${id}/views/top-songs`;
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) {
    const text = await res.text();
    return new Response(text, { status: res.status });
  }
  const data = await res.json();
  return Response.json({ songs: data?.data ?? [] });
}
