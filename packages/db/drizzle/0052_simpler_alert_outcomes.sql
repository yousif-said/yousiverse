-- An alert that came through says only where: "now on Netflix".
UPDATE "alerts" SET "outcome" = replace(replace("outcome", ', which you subscribe to', ''), 'now streaming on ', 'now on ') WHERE "outcome" IS NOT NULL;
