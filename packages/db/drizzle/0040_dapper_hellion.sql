CREATE TABLE "discover_checks" (
	"shelf" text PRIMARY KEY NOT NULL,
	"checked_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "discover_titles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"shelf" text NOT NULL,
	"position" integer NOT NULL,
	"type" "media_type" NOT NULL,
	"provider_id" text NOT NULL,
	"title" text NOT NULL,
	"release_year" integer,
	"release_date" date,
	"poster_url" text,
	"backdrop_url" text,
	"genres" text[] DEFAULT '{}' NOT NULL,
	CONSTRAINT "discover_titles_shelf_type_providerId_unique" UNIQUE("shelf","type","provider_id")
);
--> statement-breakpoint
CREATE TABLE "hidden_suggestions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"type" "media_type" NOT NULL,
	"provider_id" text NOT NULL,
	"title" text NOT NULL,
	"release_year" integer,
	"poster_url" text,
	"backdrop_url" text,
	"hidden_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "hidden_suggestions_userId_type_providerId_unique" UNIQUE("user_id","type","provider_id")
);
--> statement-breakpoint
ALTER TABLE "similar_titles" ADD COLUMN "genres" text[] DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE "hidden_suggestions" ADD CONSTRAINT "hidden_suggestions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "discover_titles_shelf_position_index" ON "discover_titles" USING btree ("shelf","position");