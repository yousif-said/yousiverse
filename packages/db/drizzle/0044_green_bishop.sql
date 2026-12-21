ALTER TABLE "creators" ADD COLUMN "featured_at" timestamp with time zone;--> statement-breakpoint
CREATE INDEX "creators_featured_at_index" ON "creators" USING btree ("featured_at");