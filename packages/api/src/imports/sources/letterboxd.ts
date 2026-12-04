import { cell, readTable } from "../csv";
import {
  ImportFileError,
  type ParsedImport,
  RowCollection,
  toDay,
  toQuarterPoints,
  toReview,
  toYear,
} from "../rows";
import type { UploadedFile } from "./index";

/**
 * Letterboxd's export is a folder of files. `watched.csv`, `diary.csv`, `ratings.csv` and
 * `reviews.csv` all describe films the person has seen; `watchlist.csv` has the same columns as
 * `watched.csv` and can only be told apart by its name.
 */
export function parseLetterboxd(files: UploadedFile[]): ParsedImport {
  const collection = new RowCollection();
  // The diary and reviews say when a film was watched. `watched.csv` only says when it was
  // logged, which stands in for a film with no watched date.
  const loggedOn = new Map<string, string>();

  // Ratings are read last so the rating file, which holds the current rating, has the last word.
  const ordered = [...files].sort(
    (a, b) => Number(/rating/i.test(a.name)) - Number(/rating/i.test(b.name)),
  );
  for (const file of ordered) {
    // In the same folder, and about the person instead of films.
    if (/^(profile|comments)\b.*\.csv$/i.test(file.name)) continue;
    const { columns, records } = readTable(file.text);
    if (!columns.includes("name") || !columns.includes("year")) {
      throw new ImportFileError(
        `${file.name} does not look like a Letterboxd file: it has no Name and Year columns.`,
      );
    }
    const isWatchlist = /watchlist/i.test(file.name);
    const isWatched = /^watched\b/i.test(file.name);

    for (const record of records) {
      const title = cell(record, "name");
      if (!title) continue;
      const year = toYear(cell(record, "year"));
      const key = `${title.toLowerCase()}|${year}`;
      const logged = isWatched ? toDay(cell(record, "date")) : null;
      if (logged) loggedOn.set(key, logged);
      collection.add(key, {
        type: "movie",
        title,
        year,
        creator: null,
        externalId: null,
        externalKind: null,
        status: isWatchlist ? "want" : "finished",
        rating: toQuarterPoints(cell(record, "rating"), 5),
        review: toReview(cell(record, "review")),
        finishedOn: toDay(cell(record, "watched date")),
      });
    }
  }
  const rows = collection.toArray().map((row) => ({
    ...row,
    finishedOn:
      row.status === "finished"
        ? (row.finishedOn ?? loggedOn.get(`${row.title.toLowerCase()}|${row.year}`) ?? null)
        : null,
  }));
  return { rows, skipped: 0 };
}
