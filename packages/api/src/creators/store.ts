import type { Database } from "@yousiverse/db";
import {
  creatorCredits,
  creators,
  media,
  mediaCredits,
  type Provider,
} from "@yousiverse/db/schema";
import type { CatalogCreator, CatalogMaker } from "@yousiverse/integrations/catalog";
import { ProviderError } from "@yousiverse/integrations/errors";
import * as openLibrary from "@yousiverse/integrations/open-library";
import * as tmdb from "@yousiverse/integrations/tmdb";
import { and, eq, sql } from "drizzle-orm";
import { type Later, laterOnce } from "../later";

type Transaction = Parameters<Parameters<Database["transaction"]>[0]>[0];

const REFRESH_AFTER_MS = 30 * 24 * 60 * 60 * 1000;

export const CREATOR_KINDS = { person: "tmdb", author: "open_library" } as const satisfies Record<
  string,
  Provider
>;
export type CreatorKind = keyof typeof CREATOR_KINDS;

export const kindOf = (provider: Provider): CreatorKind =>
  provider === "open_library" ? "author" : "person";

export async function saveMakers(
  tx: Transaction,
  mediaId: string,
  provider: Provider,
  makers: CatalogMaker[],
): Promise<void> {
  await tx.delete(mediaCredits).where(eq(mediaCredits.mediaId, mediaId));
  await tx.update(media).set({ creditedAt: new Date() }).where(eq(media.id, mediaId));
  if (makers.length === 0) return;

  const people = [...new Map(makers.map((maker) => [maker.id, maker])).values()];
  const saved = await tx
    .insert(creators)
    .values(
      people.map(({ id, name, knownFor, photoUrl }) => ({
        provider,
        providerId: id,
        name,
        knownFor,
        photoUrl,
      })),
    )
    .onConflictDoUpdate({
      target: [creators.provider, creators.providerId],
      set: {
        name: sql`excluded."name"`,
        knownFor: sql`coalesce(excluded."known_for", ${creators.knownFor})`,
        photoUrl: sql`coalesce(excluded."photo_url", ${creators.photoUrl})`,
      },
    })
    .returning({ id: creators.id, providerId: creators.providerId });
  const creatorIds = new Map(saved.map((creator) => [creator.providerId, creator.id]));

  await tx.insert(mediaCredits).values(
    makers.flatMap((maker, position) => {
      const creatorId = creatorIds.get(maker.id);
      return creatorId
        ? [{ mediaId, creatorId, job: maker.job, character: maker.character, position }]
        : [];
    }),
  );
}

async function refresh(db: Database, provider: Provider, providerId: string): Promise<string> {
  const found: CatalogCreator =
    provider === "open_library"
      ? await openLibrary.getAuthor(providerId)
      : await tmdb.getPerson(providerId);
  const details = {
    name: found.name,
    knownFor: found.knownFor,
    photoUrl: found.photoUrl,
    syncedAt: new Date(),
  };
  return db.transaction(async (tx) => {
    const [saved] = await tx
      .insert(creators)
      .values({ provider, providerId: found.id, ...details })
      .onConflictDoUpdate({ target: [creators.provider, creators.providerId], set: details })
      .returning({ id: creators.id });
    if (!saved) throw new Error(`Saving creator ${provider} ${found.id} returned no row.`);
    await tx.delete(creatorCredits).where(eq(creatorCredits.creatorId, saved.id));
    if (found.credits.length > 0) {
      await tx.insert(creatorCredits).values(
        found.credits.map((credit) => ({
          creatorId: saved.id,
          type: credit.type,
          providerId: credit.providerId,
          title: credit.title,
          releaseYear: credit.releaseYear,
          releaseDate: credit.releaseDate ?? null,
          posterUrl: credit.posterUrl,
          backdropUrl: credit.backdropUrl,
          roles: credit.roles,
        })),
      );
    }
    return saved.id;
  });
}

export async function ensureCreator(
  db: Database,
  kind: CreatorKind,
  providerId: string,
  { later }: { later?: Later } = {},
): Promise<string> {
  const provider = CREATOR_KINDS[kind];
  const [stored] = await db
    .select({ id: creators.id, syncedAt: creators.syncedAt })
    .from(creators)
    .where(and(eq(creators.provider, provider), eq(creators.providerId, providerId)));

  if (stored?.syncedAt && Date.now() - stored.syncedAt.getTime() < REFRESH_AFTER_MS) {
    return stored.id;
  }
  if (stored?.syncedAt && later) {
    laterOnce(later, `creator:${provider}:${providerId}`, async () => {
      try {
        await refresh(db, provider, providerId);
      } catch (error) {
        if (!(error instanceof ProviderError)) throw error;
        console.warn(`Kept stored creator ${provider} ${providerId}; refresh failed.`, error);
      }
    });
    return stored.id;
  }
  try {
    return await refresh(db, provider, providerId);
  } catch (error) {
    if (stored?.syncedAt && error instanceof ProviderError && error.kind !== "not_found") {
      console.warn(`Serving stored creator ${provider} ${providerId}; refresh failed.`, error);
      return stored.id;
    }
    throw error;
  }
}
