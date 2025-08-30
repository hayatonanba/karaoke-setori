// src/server/auth/deviceCookie.ts
import { cookies } from "next/headers";
import { randomUUID } from "crypto";

const COOKIE_NAME = "device_id";

export async function getDeviceIdFromCookie(): Promise<string | null> {
  return (await cookies()).get(COOKIE_NAME)?.value ?? null;
}

export async function setDeviceIdCookieIfMissing(): Promise<string> {
  const exist = await getDeviceIdFromCookie();
  if (exist) return exist;

  const id = randomUUID();
  // ここでは id だけ返す。実際の Set-Cookie は Route 側で行う（serializeDeviceCookieを利用）。
  return id;
}

export function serializeDeviceCookie(id: string): string {
  const attrs = [
    `${COOKIE_NAME}=${id}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${60 * 60 * 24 * 180}`, // 180d
  ];
  // DEV考慮: ローカルHTTPでは Secure を付けるとクッキーが保存されない
  if (process.env.NODE_ENV === "production") attrs.splice(3, 0, "Secure");
  return attrs.join("; ");
}
