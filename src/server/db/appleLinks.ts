// src/server/db/appleLinks.ts

import { eq } from "drizzle-orm";
import { db } from ".";
import { appleLinks } from "./schema";

type UpsertArgs = {
  deviceId: string;
  storefront: string;
  userTokenEnc: string;
};

export async function upsertAppleLink({ deviceId, storefront, userTokenEnc }: UpsertArgs) {
  const now = Date.now();
  await db
    .insert(appleLinks)
    .values({
      deviceId,
      storefront,
      userTokenEnc,
      createdAt: new Date(now),
      lastSeenAt: new Date(now),
    })
    .onConflictDoUpdate({
      target: appleLinks.deviceId,
      set: { storefront, userTokenEnc, lastSeenAt: new Date(now) },
    });
}

export async function findAppleLink(deviceId: string) {
  const rows = await db.select().from(appleLinks).where(eq(appleLinks.deviceId, deviceId)).limit(1);
  return rows[0] ?? null;
}
