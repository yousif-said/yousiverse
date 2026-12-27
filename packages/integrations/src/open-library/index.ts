import type { z } from "zod";
import type { CatalogBook, CatalogCreator, CatalogSearchResult, ShelfKind } from "../catalog";
import { env } from "../env";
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
// Open Library allows more to an app that says how to reach its owner.
const USER_AGENT = `Yousiverse/1.0 (+https://yousiverse.com${env.CONTACT_EMAIL ? `; ${env.CONTACT_EMAIL}` : ""})`;
const COVER_URL = "https://covers.openlibrary.org/b/id";
const AUTHOR_PHOTO_URL = "https://covers.openlibrary.org/a/id";
const WORK_ID = /^OL\d+W$/;
const AUTHOR_KEY = /^OL\d+A$/;

type CoverSize = "M" | "L";

function coverUrl(coverId: number | null | undefined, size: CoverSize): string | null {
  return coverId && coverId > 0 ? `${COVER_URL}/${coverId}-${size}.jpg` : null;
}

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
  return requestJson(
    "open_library",
    url,
    schema,
    { headers: { "User-Agent": USER_AGENT } },
    { timeoutMs },
  );
}

const SEARCH_TIMEOUT_MS = 5_000;

export const FOUND_AT_ONCE = 20;

export async function search(query: string, page = 1): Promise<CatalogSearchResult[]> {
  const { docs } = await request(
    "/search.json",
    searchResponse,
    {
      q: query,
      fields: NAMED_FIELDS,
      limit: String(FOUND_AT_ONCE),
      ...(page > 1 ? { page: String(page) } : {}),
      ...ENGLISH,
    },
    SEARCH_TIMEOUT_MS,
  );

  return docs.map(found);
}

function found(doc: z.infer<typeof searchResponse>["docs"][number]): CatalogSearchResult {
  const { title, authors, otherNames, coverId } = inEnglish(doc);
  return {
    type: "book",
    providerId: workIdOf(doc.key),
    title,
    releaseDate: null,
    releaseYear: doc.first_publish_year ?? null,
    posterUrl: coverUrl(coverId, "M"),
    backdropUrl: null,
    authors,
    ...(doc.author_key.length === authors.length ? { authorKeys: doc.author_key } : {}),
    otherNames,
    popularity: doc.readinglog_count ?? 0,
  };
}

const SHELF_SIZE = "20";
const ACCLAIMED_RATINGS = 500;
const ACCLAIMED_RATINGS_IN_SUBJECT = 200;
const LAST_YEAR_STILL_NEW_UNTIL_MONTH = 3;
const FEWEST_READERS = 25;

export async function getShelf(
  kind: Exclude<ShelfKind, "soon">,
  { today, subject, page = 1 }: { today: string; subject?: string; page?: number },
): Promise<CatalogSearchResult[]> {
  const ofSubject = subject === undefined ? "" : ` subject:"${subject.replaceAll('"', "")}"`;
  const searched = async (q: string, sort: string) => {
    const { docs } = await request("/search.json", searchResponse, {
      q: `${q}${ofSubject}`.trim(),
      sort,
      fields: FOUND_FIELDS,
      limit: SHELF_SIZE,
      ...(page > 1 ? { offset: String((page - 1) * Number(SHELF_SIZE)) } : {}),
      ...ENGLISH,
    });
    return docs;
  };
  const year = Number(today.slice(0, 4));
  const since = Number(today.slice(5, 7)) <= LAST_YEAR_STILL_NEW_UNTIL_MONTH ? year - 1 : year;
  const asked = {
    trending: async () =>
      subject === undefined
        ? (
            await request("/trending/weekly.json", trendingResponse, {
              limit: SHELF_SIZE,
              ...(page > 1 ? { page: String(page) } : {}),
            })
          ).works
        : searched("", "trending"),
    new: () => searched(`first_publish_year:[${since} TO ${year}] language:eng`, "readinglog"),
    acclaimed: () =>
      searched(
        `ratings_count:[${subject === undefined ? ACCLAIMED_RATINGS : ACCLAIMED_RATINGS_IN_SUBJECT} TO *] language:eng`,
        "rating",
      ),
  };
  const genres = subject === undefined ? [] : [subject];
  const docs = await asked[kind]();
  const shown =
    kind === "new" ? docs.filter((doc) => (doc.readinglog_count ?? 0) >= FEWEST_READERS) : docs;
  return shown.map((doc) => ({ ...found(doc), genres }));
}

const MAX_AUTHORS_FOR_OWN_WORK = 3;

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
          releaseDate: null,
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

const MAX_MERGES_FOLLOWED = 3;
const MOST_BOOKS = "60";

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
        releaseDate: null,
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

export async function findAuthor(name: string): Promise<string | null> {
  const { docs } = await request("/search/authors.json", authorSearchResponse, {
    q: name.trim(),
    fields: "key,name",
    limit: "1",
  });
  const key = docs[0]?.key;
  return key && AUTHOR_KEY.test(key) ? key : null;
}

function comparable(title: string): string {
  return title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
}

const ISBN = /^(\d{9}[\dXx]|\d{13})$/;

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
      releaseDate: null,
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
  if (!found || (exact.length > 1 && !book.author)) return null;
  return toResult(found);
}

export async function getBook(providerId: string, mergesFollowed = 0): Promise<CatalogBook> {
  if (!WORK_ID.test(providerId)) {
    throw new ProviderError("open_library", "not_found", `not a work id: ${providerId}`);
  }

  const [work, index] = await Promise.all([
    request(`/works/${providerId}.json`, workResponse),
    request("/search.json", searchResponse, {
      q: `key:/works/${providerId}`,
      fields: WORK_FIELDS,
      limit: "1",
      ...ENGLISH,
    }),
  ]);
  const movedTo = work.location ? workIdOf(work.location) : null;
  if (movedTo && movedTo !== providerId && mergesFollowed < MAX_MERGES_FOLLOWED) {
    return getBook(movedTo, mergesFollowed + 1);
  }

  const indexed = index.docs[0];
  const english = indexed && inEnglish(indexed);
  const title = english?.title ?? work.title;
  if (!title) throw new ProviderError("open_library", "invalid_response", "work has no title");

  return {
    providerId: workIdOf(work.key),
    title,
    overview: plainDescription(work.description),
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
