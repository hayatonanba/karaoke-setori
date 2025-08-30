import "server-only";
import { signDevToken } from "@/server/apple/devToken";

export const runtime = "nodejs";

export async function GET() {
  // 有効期限1h。MusicKit初期化のみに使用する前提
  return Response.json({ devToken: signDevToken() });
}
