export const SEARCH_FIELDS = "key,title,author_name,first_publish_year,cover_i";

const ENGLISH_FIELDS =
  "author_alternative_name,editions,editions.title,editions.language,editions.cover_i";

export const FOUND_FIELDS = `${SEARCH_FIELDS},readinglog_count,${ENGLISH_FIELDS}`;

export const NAMED_FIELDS = `${FOUND_FIELDS},author_key`;
export const WORK_FIELDS = `${SEARCH_FIELDS},author_key,number_of_pages_median,${ENGLISH_FIELDS}`;
export const AUTHOR_FIELDS = `${SEARCH_FIELDS},language,${ENGLISH_FIELDS}`;

export const ENGLISH = { lang: "en" };
