ALTER TABLE "library_entries" DROP CONSTRAINT "library_entries_pages_read_positive";--> statement-breakpoint
ALTER TABLE "library_entries" DROP CONSTRAINT "library_entries_minutes_played_positive";--> statement-breakpoint
ALTER TABLE "clubs" DROP COLUMN "banner";--> statement-breakpoint
ALTER TABLE "import_items" DROP COLUMN "minutes_played";--> statement-breakpoint
ALTER TABLE "library_entries" DROP COLUMN "pages_read";--> statement-breakpoint
ALTER TABLE "library_entries" DROP COLUMN "minutes_played";--> statement-breakpoint
ALTER TABLE "list_items" DROP COLUMN "note";--> statement-breakpoint
DROP TYPE "public"."club_banner";