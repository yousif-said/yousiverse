CREATE TYPE "public"."report_outcome" AS ENUM('kept', 'removed', 'suspended');--> statement-breakpoint
ALTER TYPE "public"."email_kind" ADD VALUE 'change_email';--> statement-breakpoint
ALTER TYPE "public"."email_kind" ADD VALUE 'notice';--> statement-breakpoint
ALTER TYPE "public"."report_subject" ADD VALUE 'club';--> statement-breakpoint
ALTER TYPE "public"."report_subject" ADD VALUE 'discussion';--> statement-breakpoint
ALTER TYPE "public"."report_subject" ADD VALUE 'post';--> statement-breakpoint
ALTER TYPE "public"."report_subject" ADD VALUE 'list';--> statement-breakpoint
ALTER TYPE "public"."report_subject" ADD VALUE 'note';--> statement-breakpoint
CREATE TABLE "provider_answers" (
	"key" text PRIMARY KEY NOT NULL,
	"answer" jsonb NOT NULL,
	"fetched_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "provider_uses" (
	"provider" text NOT NULL,
	"day" date NOT NULL,
	"uses" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "provider_uses_provider_day_pk" PRIMARY KEY("provider","day")
);
--> statement-breakpoint
ALTER TABLE "media" ADD COLUMN "watchmode_id" integer;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "collapsed" text[] DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "suspended_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "reactions" ADD COLUMN "recipient_id" text;--> statement-breakpoint
ALTER TABLE "reports" ADD COLUMN "thread_id" uuid;--> statement-breakpoint
ALTER TABLE "reports" ADD COLUMN "post_id" uuid;--> statement-breakpoint
ALTER TABLE "reports" ADD COLUMN "list_id" uuid;--> statement-breakpoint
ALTER TABLE "reports" ADD COLUMN "recommendation_id" uuid;--> statement-breakpoint
ALTER TABLE "reports" ADD COLUMN "outcome" "report_outcome";--> statement-breakpoint
CREATE INDEX "provider_answers_fetched_at_index" ON "provider_answers" USING btree ("fetched_at");--> statement-breakpoint
ALTER TABLE "reactions" ADD CONSTRAINT "reactions_recipient_id_users_id_fk" FOREIGN KEY ("recipient_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "club_replies_author_id_index" ON "club_replies" USING btree ("author_id");--> statement-breakpoint
CREATE INDEX "club_threads_author_id_index" ON "club_threads" USING btree ("author_id");--> statement-breakpoint
CREATE INDEX "media_provider_synced_at_index" ON "media" USING btree ("provider","synced_at");--> statement-breakpoint
CREATE INDEX "ratings_episode_id_index" ON "ratings" USING btree ("episode_id");--> statement-breakpoint
CREATE INDEX "reactions_unseen_likes_idx" ON "reactions" USING btree ("recipient_id") WHERE "reactions"."liked" and "reactions"."seen_at" is null;--> statement-breakpoint
CREATE INDEX "reactions_recipient_id_created_at_index" ON "reactions" USING btree ("recipient_id","created_at");--> statement-breakpoint
CREATE INDEX "reviews_episode_id_index" ON "reviews" USING btree ("episode_id");--> statement-breakpoint
CREATE INDEX "reports_about_user_id_index" ON "reports" USING btree ("about_user_id");--> statement-breakpoint
UPDATE "reactions" SET "recipient_id" = coalesce(
  (SELECT "user_id" FROM "reviews" WHERE "reviews"."id" = "reactions"."review_id"),
  (SELECT "user_id" FROM "review_replies" WHERE "review_replies"."id" = "reactions"."review_reply_id"),
  (SELECT "author_id" FROM "club_threads" WHERE "club_threads"."id" = "reactions"."club_thread_id"),
  (SELECT "author_id" FROM "club_replies" WHERE "club_replies"."id" = "reactions"."club_reply_id")
);
