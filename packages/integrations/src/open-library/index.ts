import type { z } from "zod";
import type { CatalogBook, CatalogCreator, CatalogSearchResult, ShelfKind } from "../catalog";
import { ProviderError } from "../errors";
import { requestJson } from "../http";
import { isLatin } from "../words";
import {
  AUTHOR_FIELDS,
  ENGLISH,
  FOUND_FIELDS,
  NAMED_FIELDS,
  SEARCH_FIELDS,
  WORK_FIELDS,
} from "./fields";
import {
  authorResponse,
  authorSearchResponse,
  searchResponse,
  trendingResponse,
  workResponse,
} from "./schemas";
import { inEnglish, latinName, plainDescription, readableSubjects } from "./text";

const API_URL = "https://openlibrary.org";
const COVER_URL = "https://covers.openlibrary.org/b/id";
const AUTHOR_PHOTO_URL = "https://covers.openlibrary.org/a/id";
const WORK_ID = /^OL\d+W$/;
const AUTHOR_KEY = /^OL\d+A$/;

type CoverSize = "M" | "L";

function coverUrl(coverId: number | null | undefined, size: CoverSize): string | null {
  return coverId && coverId > 0 ? `${COVER_URL}/${coverId}-${size}.jpg` : null;
}

/** "/works/OL123W" → "OL123W" */
function workIdOf(key: string): string {
  return key.slice(key.lastIndexOf("/") + 1);
}

function request<Schema extends Parameters<typeof requestJson>[2]>(
  path: string,
  schema: Schema,
  params: Record<string, string> = {},
  timeoutMs?: number,
) {
  const url = new URL(`${API_URL}${path}`);
  url.search = new URLSearchParams(params).toString();
  return requestJson("open_library", url, schema, undefined, { timeoutMs });
}

/** Open Library is the slowest source; a search gives up on it sooner than other requests do. */
const SEARCH_TIMEOUT_MS = 5_000;

/**
 * Works that answer what was typed, each named as an English reader knows it. The text is
 * Open Library's own search language, so a word may end in `*` to match however it goes on.
 */
export async function search(query: string): Promise<CatalogSearchResult[]> {
  const { docs } = await request(
    "/search.json",
    searchResponse,
    { q: query, fields: NAMED_FIELDS, limit: "20", ...ENGLISH },
    SEARCH_TIMEOUT_MS,
  );

  return docs.map(found);
}

/** A work from the search index as a result, named as an English reader knows it. */
function found(doc: z.infer<typeof searchResponse>["docs"][number]): CatalogSearchResult {
  const { title, authors, otherNames, coverId } = inEnglish(doc);
  return {
    type: "book",
    providerId: workIdOf(doc.key),
    title,
    releaseYear: doc.first_publish_year ?? null,
    posterUrl: coverUrl(coverId, "M"),
    backdropUrl: null,
    authors,
    // Only a search that asked for the keys has one for every name.
    ...(doc.author_key.length === authors.length ? { authorKeys: doc.author_key } : {}),
    otherNames,
    popularity: doc.readinglog_count ?? 0,
  };
}

const SHELF_SIZE = "20";
/** A book needs this many ratings before its average says anything; fewer within one subject. */
const ACCLAIMED_RATINGS = 500;
const ACCLAIMED_RATINGS_IN_SUBJECT = 200;
/** Early in a year few of its books are out or read yet, so last year's still count as new. */
const LAST_YEAR_STILL_NEW_UNTIL_MONTH = 3;

/**
 * One of Discover's shelves of books, perhaps of one subject: what readers are picking up
 * this week, the most read of the books first published this year, or the best rated. Open
 * Library knows no release dates ahead of time, so there is nothing "coming soon". `today`
 * is the US calendar day.
 */
export async function getShelf(
  kind: Exclude<ShelfKind, "soon">,
  { today, subject }: { today: string; subject?: string },
): Promise<CatalogSearchResult[]> {
  const ofSubject = subject === undefined ? "" : ` subject:"${subject.replaceAll('"', "")}"`;
  const searched = async (q: string, sort: string) => {
    const { docs } = await request("/search.json", searchResponse, {
      q: `${q}${ofSubject}`.trim(),
      sort,
      fields: FOUND_FIELDS,
      limit: SHELF_SIZE,
      ...ENGLISH,
    });
    return docs;
  };
  const year = Number(today.slice(0, 4));
  const since = Number(today.slice(5, 7)) <= LAST_YEAR_STILL_NEW_UNTIL_MONTH ? year - 1 : year;
  const asked = {
    trending: async () =>
      subject === undefined
        ? (await request("/trending/weekly.json", trendingResponse, { limit: SHELF_SIZE })).works
        : searched("", "trending"),
    new: () => searched(`first_publish_year:[${since} TO ${year}] language:eng`, "readinglog"),
    acclaimed: () =>
      searched(
        `ratings_count:[${subject === undefined ? ACCLAIMED_RATINGS : ACCLAIMED_RATINGS_IN_SUBJECT} TO *] language:eng`,
        "rating",
      ),
  };
  const genres = subject === undefined ? [] : [subject];
  return (await asked[kind]()).map((doc) => ({ ...found(doc), genres }));
}

// A book with more credited authors than this is an anthology, not the author's own work.
const MAX_AUTHORS_FOR_OWN_WORK = 3;

/**
 * An author's books that have an English edition, the most widely published first. Open Library
 * has no "similar books", so this is what stands in for it. Works whose language is not recorded
 * are left out: most are single foreign editions listed apart from the book they translate.
 */
export async function getByAuthor(author: string): Promise<CatalogSearchResult[]> {
  const name = author.trim();
  if (!name) return [];
  const { docs } = await request("/search.json", searchResponse, {
    author: name,
    fields: AUTHOR_FIELDS,
    sort: "editions",
    limit: "20",
    ...ENGLISH,
  });

  return (
    docs
      .filter(
        (doc) =>
          doc.language.includes("eng") &&
          doc.author_name.length <= MAX_AUTHORS_FOR_OWN_WORK &&
          // An author filed under another script is asked for by the Latin spelling of their name.
          [...doc.author_name, ...doc.author_alternative_name].some(
            (credited) => comparable(credited) === comparable(name),
          ),
      )
      .map((doc) => {
        const { title, coverId } = inEnglish(doc);
        return {
          type: "book" as const,
          providerId: workIdOf(doc.key),
          title,
          releaseYear: doc.first_publish_year ?? null,
          posterUrl: coverUrl(coverId, "M"),
          backdropUrl: null,
        };
      })
      // An edition never joined to its work is listed as a book of its own: the first is the work.
      .filter(
        (book, index, books) =>
          books.findIndex((other) => comparable(other.title) === comparable(book.title)) === index,
      )
  );
}

/** How many merges in a row are followed before a record is taken as it is. */
const MAX_MERGES_FOLLOWED = 3;
/** How many of an author's books their page lists. */
const MOST_BOOKS = "60";

/**
 * An author by their Open Library key, and their books that have an English edition, the most
 * widely published first. Going by the key finds an author whose books are filed under a name
 * in another script, which asking by name does not. The name is the Latin spelling where the
 * record's own is in another script. An author merged into another answers as that one, so
 * the returned `id` can differ from the key asked for.
 */
export async function getAuthor(key: string, mergesFollowed = 0): Promise<CatalogCreator> {
  if (!AUTHOR_KEY.test(key)) {
    throw new ProviderError("open_library", "not_found", `not an author key: ${key}`);
  }
  const author = await request(`/authors/${key}.json`, authorResponse);
  const movedTo = author.location ? workIdOf(author.location) : null;
  if (movedTo && movedTo !== key && mergesFollowed < MAX_MERGES_FOLLOWED) {
    return getAuthor(movedTo, mergesFollowed + 1);
  }
  if (!author.name) throw new ProviderError("open_library", "not_found", "author has no name");

  const { docs } = await request("/search.json", searchResponse, {
    q: `author_key:${key}`,
    fields: AUTHOR_FIELDS,
    sort: "editions",
    limit: MOST_BOOKS,
    ...ENGLISH,
  });
  const books = docs
    .filter(
      (doc) => doc.language.includes("eng") && doc.author_name.length <= MAX_AUTHORS_FOR_OWN_WORK,
    )
    .map((doc) => {
      const { title, coverId } = inEnglish(doc);
      return {
        type: "book" as const,
        providerId: workIdOf(doc.key),
        title,
        releaseYear: doc.first_publish_year ?? null,
        posterUrl: coverUrl(coverId, "M"),
        backdropUrl: null,
        roles: ["Author"],
      };
    })
    // An edition never joined to its work is listed as a book of its own: the first is the work.
    .filter(
      (book, index, all) =>
        all.findIndex((other) => comparable(other.title) === comparable(book.title)) === index,
    );
  const photo = author.photos.find((id) => id !== null && id > 0);
  return {
    id: key,
    name: isLatin(author.name) ? author.name : (latinName(author.alternate_names) ?? author.name),
    knownFor: "Author",
    photoUrl: photo ? `${AUTHOR_PHOTO_URL}/${photo}-M.jpg` : null,
    credits: books,
  };
}

/** The key of the author best known by a name, or null: for an address that still names one. */
export async function findAuthor(name: string): Promise<string | null> {
  const { docs } = await request("/search/authors.json", authorSearchResponse, {
    q: name.trim(),
    fields: "key,name",
    limit: "1",
  });
  const key = docs[0]?.key;
  return key && AUTHOR_KEY.test(key) ? key : null;
}

/** Lowercase letters and digits only, so punctuation and capitals do not stop titles matching. */
function comparable(title: string): string {
  return title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
}

const ISBN = /^(\d{9}[\dXx]|\d{13})$/;

/**
 * Finds the one book an ISBN, or failing that a title and author, names, for matching rows
 * imported from another service. Returns null rather than guess: an ISBN match must have a
 * title that agrees, and without one only a book with exactly that title counts.
 */
export async function findBook(book: {
  isbn: string | null;
  title: string;
  author: string | null;
}): Promise<CatalogSearchResult | null> {
  const toResult = (doc: {
    key: string;
    title: string;
    first_publish_year?: number;
    cover_i?: number;
  }) =>
    ({
      type: "book",
      providerId: workIdOf(doc.key),
      title: doc.title,
      releaseYear: doc.first_publish_year ?? null,
      posterUrl: coverUrl(doc.cover_i, "M"),
      backdropUrl: null,
    }) satisfies CatalogSearchResult;

  if (book.isbn && ISBN.test(book.isbn)) {
    const byIsbn = await request("/search.json", searchResponse, {
      q: `isbn:${book.isbn}`,
      fields: SEARCH_FIELDS,
      limit: "1",
    });
    // Open Library has some wrong ISBNs, so the titles must agree too. One containing the other
    // is enough: editions differ in subtitles.
    const [doc] = byIsbn.docs;
    if (doc) {
      const [found, wanted] = [comparable(doc.title), comparable(book.title)];
      if (found && wanted && (found.includes(wanted) || wanted.includes(found))) {
        return toResult(doc);
      }
    }
  }

  const byTitle = await request("/search.json", searchResponse, {
    title: book.title,
    ...(book.author ? { author: book.author } : {}),
    fields: SEARCH_FIELDS,
    limit: "5",
  });
  const exact = byTitle.docs.filter((doc) => comparable(doc.title) === comparable(book.title));
  const [found] = exact;
  // With no author to narrow the search, two works with the same title cannot be told apart.
  if (!found || (exact.length > 1 && !book.author)) return null;
  return toResult(found);
}

/**
 * Fetches a work. Open Library merges duplicate works, so the returned `providerId` can differ
 * from the one asked for; callers should treat the returned id as the real one.
 */
export async function getBook(providerId: string, mergesFollowed = 0): Promise<CatalogBook> {
  if (!WORK_ID.test(providerId)) {
    throw new ProviderError("open_library", "not_found", `not a work id: ${providerId}`);
  }

  // The work record has the description; authors, year, and page count are only in the search index.
  const [work, index] = await Promise.all([
    request(`/works/${providerId}.json`, workResponse),
    request("/search.json", searchResponse, {
      q: `key:/works/${providerId}`,
      fields: WORK_FIELDS,
      limit: "1",
      ...ENGLISH,
    }),
  ]);
  // Some works name themselves as where they moved to; only a different work is followed.
  const movedTo = work.location ? workIdOf(work.location) : null;
  if (movedTo && movedTo !== providerId && mergesFollowed < MAX_MERGES_FOLLOWED) {
    return getBook(movedTo, mergesFollowed + 1);
  }

  const indexed = index.docs[0];
  // The index says what an English reader calls the work; the work record alone names it as
  // it was first published.
  const english = indexed && inEnglish(indexed);
  const title = english?.title ?? work.title;
  if (!title) throw new ProviderError("open_library", "invalid_response", "work has no title");

  return {
    providerId: workIdOf(work.key),
    title,
    overview: plainDescription(work.description),
    // Open Library knows the year a work was first published, not the day.
    releaseDate: null,
    releaseYear: indexed?.first_publish_year ?? null,
    posterUrl: coverUrl(work.covers[0] ?? indexed?.cover_i, "L"),
    backdropUrl: null,
    genres: readableSubjects(work.subjects),
    authors: english?.authors ?? [],
    pageCount: indexed?.number_of_pages_median ?? null,
    makers: (english?.authors ?? []).flatMap((name, position) => {
      const key = indexed?.author_key[position];
      return key && AUTHOR_KEY.test(key)
        ? [
            {
              id: key,
              name,
              knownFor: "Author",
              photoUrl: null,
              job: "author" as const,
              character: null,
            },
          ]
        : [];
    }),
  };
}
