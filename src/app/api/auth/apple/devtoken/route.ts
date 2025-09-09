import "server-only";
import { signDevToken } from "@/server/apple/devToken";

export const runtime = "nodejs";

export async function GET() {
  const devToken = await signDevToken();
  return Response.json({ devToken });
}
