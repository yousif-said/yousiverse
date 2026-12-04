CREATE TYPE "public"."picture_kind" AS ENUM('initials', 'drawn', 'upload', 'poster');--> statement-breakpoint
ALTER TYPE "public"."report_subject" ADD VALUE 'picture';--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "picture_kind" "picture_kind" DEFAULT 'initials' NOT NULL;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "picture_drawing" text;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "picture_url" text;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "picture_media_id" uuid;--> statement-breakpoint
ALTER TABLE "profiles" ADD CONSTRAINT "profiles_picture_media_id_media_id_fk" FOREIGN KEY ("picture_media_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;