import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

export const appleLinks = sqliteTable("apple_links", {
  deviceId: text("device_id").primaryKey(),
  storefront: text("storefront").notNull(),
  userTokenEnc: text("user_token_enc").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  lastSeenAt: integer("last_seen_at", { mode: "timestamp_ms" }).notNull(),
});