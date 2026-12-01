/** The fields requested from Open Library's search index. */
export const SEARCH_FIELDS = "key,title,author_name,first_publish_year,cover_i";
/** A search by name also asks how many readers have a work on a shelf, to put the well known first. */
export const FOUND_FIELDS = `${SEARCH_FIELDS},readinglog_count`;
export const WORK_FIELDS = `${SEARCH_FIELDS},number_of_pages_median`;
export const AUTHOR_FIELDS = `${SEARCH_FIELDS},language`;
