ALTER TABLE "link_suggestions" ADD COLUMN "franchise" text;--> statement-breakpoint
-- Titles with suggestions waiting are looked up again, so those gain the name too.
DELETE FROM "link_checks" WHERE "media_id" IN (SELECT "media_id" FROM "link_suggestions" WHERE "state" = 'pending');
