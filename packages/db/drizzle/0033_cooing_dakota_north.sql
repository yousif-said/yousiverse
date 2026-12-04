ALTER TABLE "import_items" ADD COLUMN "finished_on" date;--> statement-breakpoint
ALTER TABLE "library_entries" ADD COLUMN "finished_at" timestamp with time zone;