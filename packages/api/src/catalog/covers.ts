import { del, put } from "@vercel/blob";
import type { Database } from "@yousiverse/db";
import { books, media } from "@yousiverse/db/schema";
import { fetchCover } from "@yousiverse/integrations/artwork";
import { eq } from "drizzle-orm";
import { pictureStoreToken } from "../env";

const OPEN_LIBRARY_COVER = /^https:\/\/covers\.openlibrary\.org\//;

/**
 * The cover a book was stored with before, and the app's own copy of it, if one was made: so
 * a refresh that finds the same cover keeps showing the copy.
 */
export async function keptCover(
  db: Database,
  providerId: string,
): Promise<{ source: string; copy: string } | null> {
  const [stored] = await db
    .select({ source: books.coverSource, copy: media.posterUrl })
    .from(books)
    .innerJoin(media, eq(media.id, books.mediaId))
    .where(eq(media.providerId, providerId));
  return stored?.source && stored.copy ? { source: stored.source, copy: stored.copy } : null;
}

/**
 * Makes the app's own copy of a book's cover in Vercel Blob and shows that from then on: Open
 * Library's image host is the slow one. Where Blob is not set up, or the cover cannot be read,
 * the book keeps showing Open Library's, and the next refresh tries again. `replaced` is the
 * copy of an older cover, deleted once the new one is shown.
 */
export async function keepCover(
  db: Database,
  mediaId: string,
  sourceUrl: string | null,
  replaced: string | null,
): Promise<void> {
  if (!pictureStoreToken) return;
  try {
    const cover = sourceUrl && OPEN_LIBRARY_COVER.test(sourceUrl) && (await fetchCover(sourceUrl));
    if (cover) {
      // A random name: a changed cover never shows a stale copy.
      const { url } = await put(`covers/${crypto.randomUUID()}.jpg`, cover, {
        access: "public",
        contentType: "image/jpeg",
        addRandomSuffix: false,
        token: pictureStoreToken,
      });
      await db.transaction(async (tx) => {
        await tx.update(media).set({ posterUrl: url }).where(eq(media.id, mediaId));
        await tx.update(books).set({ coverSource: sourceUrl }).where(eq(books.mediaId, mediaId));
      });
    }
  } catch (error) {
    console.warn(
      `Could not keep a copy of the cover of ${mediaId}; showing Open Library's.`,
      error,
    );
  }
  // The book shows the new cover by now, copied or not, so nothing shows the old copy.
  if (!replaced) return;
  try {
    await del(replaced, { token: pictureStoreToken });
  } catch (error) {
    console.error("A replaced cover could not be deleted from Vercel Blob", error);
  }
}
