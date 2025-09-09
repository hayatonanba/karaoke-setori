import "server-only";
import { z } from "zod";
import { signDevToken } from "@/server/apple/devToken";
import { env } from "../../../../../env";

export const runtime = "nodejs";
// Next.js requires a numeric literal here (no expressions)
export const revalidate = 86400; // 60 * 60 * 24 日次キャッシュ

const Query = z.object({
  term: z.string().min(1),
  types: z.string().default("artists"),
  limit: z.coerce.number().int().min(1).max(25).default(5),
  storefront: z.string().default(env.DEFAULT_STOREFRONT),
});

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const q = Query.parse(Object.fromEntries(searchParams));
  const dev = signDevToken();

  const url =
    `https://api.music.apple.com/v1/catalog/${q.storefront}/search` +
    `?term=${encodeURIComponent(q.term)}&types=${q.types}&limit=${q.limit}`;

  const res = await fetch(url, { headers: { Authorization: `Bearer ${dev}` } });
  if (!res.ok) return new Response(await res.text(), { status: res.status });

  const data = await res.json();
  // artists.data を薄く整形（UI側で扱いやすく）
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const artists = data?.results?.artists?.data?.map((a: any) => ({
    id: a.id,
    name: a.attributes?.name,
    artwork: a.attributes?.artwork, // {url,w,h}
    url: a.attributes?.url,
  })) ?? [];
  return Response.json({ artists });
}
