CREATE TYPE "public"."club_banner" AS ENUM('nebula', 'aurora', 'eclipse', 'comet', 'tide', 'ember', 'dusk', 'orbit');--> statement-breakpoint
CREATE TABLE "club_invites" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"club_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"invited_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "club_invites_clubId_userId_unique" UNIQUE("club_id","user_id")
);
--> statement-breakpoint
ALTER TABLE "club_threads" ADD COLUMN "media_id" uuid;--> statement-breakpoint
ALTER TABLE "clubs" ADD COLUMN "banner" "club_banner" DEFAULT 'nebula' NOT NULL;--> statement-breakpoint
ALTER TABLE "lists" ADD COLUMN "media_types" "media_type"[] DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE "club_invites" ADD CONSTRAINT "club_invites_club_id_clubs_id_fk" FOREIGN KEY ("club_id") REFERENCES "public"."clubs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "club_invites" ADD CONSTRAINT "club_invites_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "club_invites" ADD CONSTRAINT "club_invites_invited_by_users_id_fk" FOREIGN KEY ("invited_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "club_invites_user_id_index" ON "club_invites" USING btree ("user_id");--> statement-breakpoint
ALTER TABLE "club_threads" ADD CONSTRAINT "club_threads_media_id_media_id_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "club_threads_media_id_index" ON "club_threads" USING btree ("media_id");