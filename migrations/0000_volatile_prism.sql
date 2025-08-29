CREATE TABLE `apple_links` (
	`device_id` text PRIMARY KEY NOT NULL,
	`storefront` text NOT NULL,
	`user_token_enc` text NOT NULL,
	`created_at` integer NOT NULL,
	`last_seen_at` integer NOT NULL
);
