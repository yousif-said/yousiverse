CREATE TYPE "public"."credit_job" AS ENUM('director', 'writer', 'producer', 'creator', 'cast', 'author');--> statement-breakpoint
CREATE TABLE "creator_credits" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"creator_id" uuid NOT NULL,
	"type" "media_type" NOT NULL,
	"provider_id" text NOT NULL,
	"title" text NOT NULL,
	"release_year" integer,
	"release_date" date,
	"poster_url" text,
	"backdrop_url" text,
	"roles" text[] DEFAULT '{}' NOT NULL,
	CONSTRAINT "creator_credits_creatorId_type_providerId_unique" UNIQUE("creator_id","type","provider_id")
);
--> statement-breakpoint
CREATE TABLE "creators" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"provider" "provider" NOT NULL,
	"provider_id" text NOT NULL,
	"name" text NOT NULL,
	"known_for" text,
	"photo_url" text,
	"synced_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "creators_provider_providerId_unique" UNIQUE("provider","provider_id")
);
--> statement-breakpoint
CREATE TABLE "media_credits" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"media_id" uuid NOT NULL,
	"creator_id" uuid NOT NULL,
	"job" "credit_job" NOT NULL,
	"character" text,
	"position" integer NOT NULL,
	CONSTRAINT "media_credits_mediaId_creatorId_job_unique" UNIQUE("media_id","creator_id","job")
);
--> statement-breakpoint
ALTER TABLE "books" ADD COLUMN "cover_source" text;--> statement-breakpoint
ALTER TABLE "media" ADD COLUMN "credited_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "creator_credits" ADD CONSTRAINT "creator_credits_creator_id_creators_id_fk" FOREIGN KEY ("creator_id") REFERENCES "public"."creators"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "media_credits" ADD CONSTRAINT "media_credits_media_id_media_id_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "media_credits" ADD CONSTRAINT "media_credits_creator_id_creators_id_fk" FOREIGN KEY ("creator_id") REFERENCES "public"."creators"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "media_credits_creator_id_index" ON "media_credits" USING btree ("creator_id");