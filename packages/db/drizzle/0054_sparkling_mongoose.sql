ALTER TABLE "club_replies" ADD COLUMN "parent_id" uuid;--> statement-breakpoint
ALTER TABLE "club_replies" ADD CONSTRAINT "club_replies_parent_id_club_replies_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."club_replies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "club_replies_parent_id_index" ON "club_replies" USING btree ("parent_id");