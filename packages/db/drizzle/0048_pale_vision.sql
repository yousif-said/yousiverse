ALTER TYPE "public"."report_subject" ADD VALUE 'club_picture';--> statement-breakpoint
ALTER TABLE "link_suggestions" ADD COLUMN "suggested_by" text;--> statement-breakpoint
ALTER TABLE "reports" ADD COLUMN "club_id" uuid;--> statement-breakpoint
ALTER TABLE "link_suggestions" ADD CONSTRAINT "link_suggestions_suggested_by_users_id_fk" FOREIGN KEY ("suggested_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "link_suggestions_suggested_by_state_index" ON "link_suggestions" USING btree ("suggested_by","state");