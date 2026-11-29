CREATE INDEX "streaming_offers_service_id_index" ON "streaming_offers" USING btree ("service_id");--> statement-breakpoint
CREATE INDEX "club_picks_media_id_index" ON "club_picks" USING btree ("media_id");--> statement-breakpoint
CREATE INDEX "clubs_owner_id_index" ON "clubs" USING btree ("owner_id");--> statement-breakpoint
CREATE INDEX "library_entries_media_id_index" ON "library_entries" USING btree ("media_id");--> statement-breakpoint
CREATE INDEX "list_items_media_id_index" ON "list_items" USING btree ("media_id");--> statement-breakpoint
CREATE INDEX "episodes_air_date_index" ON "episodes" USING btree ("air_date");--> statement-breakpoint
CREATE INDEX "media_release_date_index" ON "media" USING btree ("release_date");--> statement-breakpoint
CREATE INDEX "media_created_at_index" ON "media" USING btree ("created_at");