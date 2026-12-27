ALTER TABLE "reactions" ADD COLUMN "seen_at" timestamp with time zone;--> statement-breakpoint
-- Likes given before they were announced are not news.
UPDATE "reactions" SET "seen_at" = "created_at";
