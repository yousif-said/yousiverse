import { db } from "@yousiverse/db";
import { books, media } from "@yousiverse/db/schema";
import * as artwork from "@yousiverse/integrations/artwork";
import { ProviderError } from "@yousiverse/integrations/errors";
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ensureImported } from "../src/catalog/import";

// Vercel Blob, as far as the app uses it: what is put is kept here, and deleting forgets it.
const stored = vi.hoisted(() => new Set<string>());
vi.mock("@vercel/blob", () => ({
  put: vi.fn(async (pathname: string) => {
    const url = `https://store.public.blob.vercel-storage.com/${pathname}`;
    stored.add(url);
    return { url, pathname };
  }),
  del: vi.fn(async (url: string) => {
    stored.delete(url);
  }),
}));

const PIRANESI = { type: "book" as const, providerId: "OL20893680W" };
const OPEN_LIBRARY = /^https:\/\/covers\.openlibrary\.org\//;
const COPY = /^https:\/\/store\.public\.blob\.vercel-storage\.com\/covers\/[0-9a-f-]+\.jpg$/;

async function storedBook() {
  const [book] = await db
    .select({ posterUrl: media.posterUrl, coverSource: books.coverSource })
    .from(media)
    .innerJoin(books, eq(books.mediaId, media.id))
    .where(eq(media.providerId, PIRANESI.providerId));
  if (!book) throw new Error("The book was not stored.");
  return book;
}

beforeEach(async () => {
  await db.delete(media);
  stored.clear();
  vi.restoreAllMocks();
  vi.spyOn(artwork, "fetchCover").mockResolvedValue(Buffer.from("a cover"));
  // Measuring reads the image itself, which a test has no way to.
  vi.spyOn(artwork, "measureArtwork").mockResolvedValue(null);
});

describe("a book's cover", () => {
  it("is copied when the book is first stored, and the copy is what is shown", async () => {
    await ensureImported(db, PIRANESI);

    const book = await storedBook();
    expect(book.posterUrl).toMatch(COPY);
    expect(book.coverSource).toMatch(OPEN_LIBRARY);
    expect([...stored]).toEqual([book.posterUrl]);
  });

  it("is copied after the response when the page should not wait", async () => {
    const tasks: (() => Promise<void>)[] = [];
    await ensureImported(db, PIRANESI, { later: (task) => void tasks.push(task) });

    expect((await storedBook()).posterUrl).toMatch(OPEN_LIBRARY);
    await Promise.all(tasks.map((task) => task()));
    expect((await storedBook()).posterUrl).toMatch(COPY);
  });

  it("keeps its copy when a refresh finds the same cover", async () => {
    await ensureImported(db, PIRANESI);
    const before = await storedBook();

    await ensureImported(db, PIRANESI, { maxAgeMs: 0 });

    expect(await storedBook()).toEqual(before);
    expect(artwork.fetchCover).toHaveBeenCalledTimes(1);
    expect(stored.size).toBe(1);
  });

  it("is copied again when Open Library has a new one, and the old copy is deleted", async () => {
    const mediaId = await ensureImported(db, PIRANESI);
    const before = await storedBook();
    // As if the copy had been made from a cover Open Library has since replaced.
    await db
      .update(books)
      .set({ coverSource: "https://covers.openlibrary.org/b/id/1-L.jpg" })
      .where(eq(books.mediaId, mediaId));

    await ensureImported(db, PIRANESI, { maxAgeMs: 0 });

    const after = await storedBook();
    expect(after.posterUrl).toMatch(COPY);
    expect(after.posterUrl).not.toBe(before.posterUrl);
    expect(after.coverSource).toBe(before.coverSource);
    expect([...stored]).toEqual([after.posterUrl]);
  });

  it("is shown from Open Library when it cannot be copied", async () => {
    vi.spyOn(artwork, "fetchCover").mockRejectedValue(
      new ProviderError("open_library", "unavailable", "covers are down"),
    );
    vi.spyOn(console, "warn").mockImplementation(() => {});

    await ensureImported(db, PIRANESI);

    const book = await storedBook();
    expect(book.posterUrl).toMatch(OPEN_LIBRARY);
    expect(book.coverSource).toBeNull();
    expect(stored.size).toBe(0);
  });

  it("is left alone for a movie, whose poster stays with its provider", async () => {
    await ensureImported(db, { type: "movie", providerId: "603" });

    expect(artwork.fetchCover).not.toHaveBeenCalled();
    expect(stored.size).toBe(0);
  });
});
