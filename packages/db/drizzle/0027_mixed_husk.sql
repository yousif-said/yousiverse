ALTER TABLE "follows" ADD COLUMN "seen_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "first_name" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "last_name" text;--> statement-breakpoint
-- People who already have a profile keep the name they had, split at its first space.
UPDATE "profiles" SET
  "first_name" = split_part(btrim("users"."name"), ' ', 1),
  "last_name" = nullif(btrim(substr(btrim("users"."name"), length(split_part(btrim("users"."name"), ' ', 1)) + 1)), '')
FROM "users" WHERE "users"."id" = "profiles"."user_id";--> statement-breakpoint
-- Follows from before this are not news to anyone.
UPDATE "follows" SET "seen_at" = "created_at";
