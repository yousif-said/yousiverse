ALTER TYPE "public"."report_subject" ADD VALUE 'reply';--> statement-breakpoint
CREATE TABLE "review_replies" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"review_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"body" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"seen_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "title_recommendations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"from_id" text NOT NULL,
	"to_id" text NOT NULL,
	"media_id" uuid NOT NULL,
	"note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"seen_at" timestamp with time zone,
	"dismissed_at" timestamp with time zone,
	CONSTRAINT "title_recommendations_fromId_toId_mediaId_unique" UNIQUE("from_id","to_id","media_id"),
	CONSTRAINT "title_recommendations_not_self" CHECK ("title_recommendations"."from_id" <> "title_recommendations"."to_id")
);
--> statement-breakpoint
ALTER TABLE "clubs" ADD COLUMN "current_pick_id" uuid;--> statement-breakpoint
ALTER TABLE "clubs" ADD COLUMN "current_pick_set_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "reviews" ADD COLUMN "spoiler" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "reports" ADD COLUMN "reply_id" uuid;--> statement-breakpoint
ALTER TABLE "review_replies" ADD CONSTRAINT "review_replies_review_id_reviews_id_fk" FOREIGN KEY ("review_id") REFERENCES "public"."reviews"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "review_replies" ADD CONSTRAINT "review_replies_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "title_recommendations" ADD CONSTRAINT "title_recommendations_from_id_users_id_fk" FOREIGN KEY ("from_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "title_recommendations" ADD CONSTRAINT "title_recommendations_to_id_users_id_fk" FOREIGN KEY ("to_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "title_recommendations" ADD CONSTRAINT "title_recommendations_media_id_media_id_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "review_replies_review_id_created_at_index" ON "review_replies" USING btree ("review_id","created_at");--> statement-breakpoint
CREATE INDEX "review_replies_user_id_index" ON "review_replies" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "title_recommendations_to_id_created_at_index" ON "title_recommendations" USING btree ("to_id","created_at");--> statement-breakpoint
CREATE INDEX "title_recommendations_media_id_index" ON "title_recommendations" USING btree ("media_id");--> statement-breakpoint
ALTER TABLE "clubs" ADD CONSTRAINT "clubs_current_pick_id_club_picks_id_fk" FOREIGN KEY ("current_pick_id") REFERENCES "public"."club_picks"("id") ON DELETE set null ON UPDATE no action;