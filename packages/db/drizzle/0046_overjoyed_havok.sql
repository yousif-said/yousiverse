CREATE TABLE "hidden_recommendation_seeds" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"media_id" uuid NOT NULL,
	"hidden_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "hidden_recommendation_seeds_userId_mediaId_unique" UNIQUE("user_id","media_id")
);
--> statement-breakpoint
ALTER TABLE "clubs" ADD COLUMN "picture_kind" text;--> statement-breakpoint
ALTER TABLE "clubs" ADD COLUMN "picture_drawing" text;--> statement-breakpoint
ALTER TABLE "clubs" ADD COLUMN "picture_url" text;--> statement-breakpoint
ALTER TABLE "list_items" ADD COLUMN "position" integer;--> statement-breakpoint
ALTER TABLE "hidden_recommendation_seeds" ADD CONSTRAINT "hidden_recommendation_seeds_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "hidden_recommendation_seeds" ADD CONSTRAINT "hidden_recommendation_seeds_media_id_media_id_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE cascade ON UPDATE no action;