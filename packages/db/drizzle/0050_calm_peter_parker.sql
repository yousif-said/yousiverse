CREATE TABLE "reactions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"review_id" uuid,
	"review_reply_id" uuid,
	"club_thread_id" uuid,
	"club_reply_id" uuid,
	"liked" boolean NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "reactions_reviewId_userId_unique" UNIQUE("review_id","user_id"),
	CONSTRAINT "reactions_reviewReplyId_userId_unique" UNIQUE("review_reply_id","user_id"),
	CONSTRAINT "reactions_clubThreadId_userId_unique" UNIQUE("club_thread_id","user_id"),
	CONSTRAINT "reactions_clubReplyId_userId_unique" UNIQUE("club_reply_id","user_id"),
	CONSTRAINT "reactions_one_subject" CHECK (num_nonnulls("reactions"."review_id", "reactions"."review_reply_id", "reactions"."club_thread_id", "reactions"."club_reply_id") = 1)
);
--> statement-breakpoint
ALTER TABLE "reactions" ADD CONSTRAINT "reactions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reactions" ADD CONSTRAINT "reactions_review_id_reviews_id_fk" FOREIGN KEY ("review_id") REFERENCES "public"."reviews"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reactions" ADD CONSTRAINT "reactions_review_reply_id_review_replies_id_fk" FOREIGN KEY ("review_reply_id") REFERENCES "public"."review_replies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reactions" ADD CONSTRAINT "reactions_club_thread_id_club_threads_id_fk" FOREIGN KEY ("club_thread_id") REFERENCES "public"."club_threads"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reactions" ADD CONSTRAINT "reactions_club_reply_id_club_replies_id_fk" FOREIGN KEY ("club_reply_id") REFERENCES "public"."club_replies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "reactions_user_id_index" ON "reactions" USING btree ("user_id");