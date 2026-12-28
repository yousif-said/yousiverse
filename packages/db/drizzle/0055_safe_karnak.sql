CREATE TABLE "season_ranks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"season_id" uuid NOT NULL,
	"position" integer NOT NULL,
	CONSTRAINT "season_ranks_userId_seasonId_unique" UNIQUE("user_id","season_id")
);
--> statement-breakpoint
ALTER TABLE "season_ranks" ADD CONSTRAINT "season_ranks_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "season_ranks" ADD CONSTRAINT "season_ranks_season_id_seasons_id_fk" FOREIGN KEY ("season_id") REFERENCES "public"."seasons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "season_ranks_season_id_index" ON "season_ranks" USING btree ("season_id");