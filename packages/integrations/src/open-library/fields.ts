/** The fields requested from Open Library's search index. */
export const SEARCH_FIELDS = "key,title,author_name,first_publish_year,cover_i";
/**
 * A work is filed under the name and the author's name it was first published with, in
 * whatever script that was. These ask for its English edition and the author's other names
 * too, so a translated book can be shown by the name an English reader knows it by.
 */
const ENGLISH_FIELDS =
  "author_alternative_name,editions,editions.title,editions.language,editions.cover_i";
/** A search by name also asks how many readers have a work on a shelf, to put the well known first. */
export const FOUND_FIELDS = `${SEARCH_FIELDS},readinglog_count,${ENGLISH_FIELDS}`;
/** What someone typed may name an author, so a search asks for each author's key as well. */
export const NAMED_FIELDS = `${FOUND_FIELDS},author_key`;
export const WORK_FIELDS = `${SEARCH_FIELDS},author_key,number_of_pages_median,${ENGLISH_FIELDS}`;
export const AUTHOR_FIELDS = `${SEARCH_FIELDS},language,${ENGLISH_FIELDS}`;
/** Sent with those fields: which language's edition to answer with. */
export const ENGLISH = { lang: "en" };
