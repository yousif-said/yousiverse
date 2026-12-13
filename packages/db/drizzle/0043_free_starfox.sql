CREATE INDEX "clubs_access_index" ON "clubs" USING btree ("access");--> statement-breakpoint
CREATE INDEX "library_entries_user_id_updated_at_index" ON "library_entries" USING btree ("user_id","updated_at");--> statement-breakpoint
CREATE INDEX "media_links_from_media_id_index" ON "media_links" USING btree ("from_media_id");--> statement-breakpoint
CREATE INDEX "lists_user_id_updated_at_index" ON "lists" USING btree ("user_id","updated_at");--> statement-breakpoint
CREATE INDEX "reviews_user_id_created_at_index" ON "reviews" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "reports_reporter_id_resolved_at_index" ON "reports" USING btree ("reporter_id","resolved_at");