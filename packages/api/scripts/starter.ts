/**
 * Gives a new catalog well-known titles to start with, and suggests the links between them.
 *
 * Titles are stored the way opening their page stores them (`ensureImported`), so they have
 * their artwork and details from the first visit. Links are not shown anywhere: they wait on
 * the review page as suggestions, like the ones Wikidata makes, until a reviewer decides.
 *
 * It only adds. A title already stored is left as it is, a pair already linked or suggested
 * (even one turned down) is not raised again, and running it twice adds nothing new. Without
 * `--write` it writes nothing and reports what it would do. It never asks for availability or
 * prices, so it spends none of the Watchmode or IsThereAnyDeal allowance.
 */
import { db } from "@yousiverse/db";
import { env } from "@yousiverse/db/env";
import { linkSuggestions, media, mediaLinks } from "@yousiverse/db/schema";
import { ProviderError } from "@yousiverse/integrations/errors";
import { and, eq, inArray, or } from "drizzle-orm";
import { ensureImported, PROVIDER_FOR } from "../src/catalog/import";
import { STARTER_LINKS, STARTER_TITLES, type StarterTitle } from "./starter-data";

const write = process.argv.includes("--write");
/** Open Library asks unregistered clients to keep to about a request a second. */
const BOOK_PAUSE_MS = 1100;
const PAUSE_MS = 150;
const RETRY_PAUSE_MS = 5000;
const TRIES = 3;

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
const named = (title: StarterTitle) => `${title.type} "${title.title}" (${title.year ?? "?"})`;

if (process.env.PROVIDER_FIXTURES === "true") {
  throw new Error("PROVIDER_FIXTURES is on: the starter titles need the providers' real answers.");
}
const { hostname } = new URL(env.DATABASE_URL);
const local = hostname === "localhost" || hostname === "127.0.0.1";
console.info(
  `${write ? "Writing to" : "Dry run against"} ${local ? "this machine's database" : "a remote database"}.`,
);

/** The stored row for a starter title, if there is one. */
async function storedId(title: StarterTitle): Promise<{ id: string; fetched: boolean } | null> {
  const [row] = await db
    .select({ id: media.id, syncedAt: media.syncedAt })
    .from(media)
    .where(
      and(
        eq(media.provider, PROVIDER_FOR[title.type]),
        eq(media.type, title.type),
        eq(media.providerId, title.providerId),
      ),
    );
  return row ? { id: row.id, fetched: row.syncedAt !== null } : null;
}

/** Stores a title from its provider, trying again when the provider is busy. */
async function store(title: StarterTitle): Promise<string> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await ensureImported(db, { type: title.type, providerId: title.providerId });
    } catch (error) {
      const busy =
        error instanceof ProviderError &&
        (error.kind === "rate_limited" || error.kind === "unavailable");
      if (!busy || attempt === TRIES) throw error;
      await wait(RETRY_PAUSE_MS * attempt);
    }
  }
}

// ---------- titles ----------
const idOf = new Map<string, string>();
const counts = { added: 0, kept: 0, failed: 0 };
const failures: string[] = [];

for (const title of STARTER_TITLES) {
  const stored = await storedId(title);
  let id = stored?.id;
  if (stored?.fetched) {
    counts.kept++;
  } else if (!write) {
    counts.added++;
  } else {
    try {
      id = await store(title);
      counts.added++;
      await wait(title.type === "book" ? BOOK_PAUSE_MS : PAUSE_MS);
    } catch (error) {
      counts.failed++;
      const why = error instanceof ProviderError ? error.kind : String(error).slice(0, 200);
      failures.push(`${named(title)}: ${why}`);
    }
  }
  if (id && title.key) idOf.set(title.key, id);
  const done = counts.added + counts.kept + counts.failed;
  if (done % 25 === 0) console.info(`  ${done} of ${STARTER_TITLES.length} titles`);
}
console.info(
  `Titles: ${counts.added} ${write ? "added" : "to add"}, ${counts.kept} already stored, ${counts.failed} failed.`,
);

// ---------- links ----------
const linkCounts = { suggested: 0, known: 0, waiting: 0 };
for (const link of STARTER_LINKS) {
  const [fromId, toId] = [idOf.get(link.from), idOf.get(link.to)];
  if (!fromId || !toId) {
    // In a dry run the titles are not stored yet, so their links can only be counted.
    if (write) failures.push(`link ${link.from} -> ${link.to}: one of its titles was not stored`);
    linkCounts.waiting++;
    continue;
  }
  const stored = await db
    .select({ id: media.id, type: media.type, providerId: media.providerId, title: media.title })
    .from(media)
    .where(inArray(media.id, [fromId, toId]));
  const from = stored.find((row) => row.id === fromId);
  const to = stored.find((row) => row.id === toId);
  if (!from?.providerId || !to?.providerId) throw new Error(`Lost a title of ${link.universe}.`);

  const [[linked], [raised]] = await Promise.all([
    db
      .select({ id: mediaLinks.id })
      .from(mediaLinks)
      .where(
        or(
          and(eq(mediaLinks.fromMediaId, fromId), eq(mediaLinks.toMediaId, toId)),
          and(eq(mediaLinks.fromMediaId, toId), eq(mediaLinks.toMediaId, fromId)),
        ),
      )
      .limit(1),
    db
      .select({ id: linkSuggestions.id })
      .from(linkSuggestions)
      .where(
        or(
          and(
            eq(linkSuggestions.mediaId, toId),
            eq(linkSuggestions.targetType, from.type),
            eq(linkSuggestions.targetProviderId, from.providerId),
          ),
          and(
            eq(linkSuggestions.mediaId, fromId),
            eq(linkSuggestions.targetType, to.type),
            eq(linkSuggestions.targetProviderId, to.providerId),
          ),
        ),
      )
      .limit(1),
  ]);
  if (linked || raised) {
    linkCounts.known++;
    continue;
  }
  if (write) {
    // Filed under the earlier work, naming the later one: "the target is the adaptation or
    // the sequel". Titles of one franchise have no direction.
    await db
      .insert(linkSuggestions)
      .values({
        mediaId: toId,
        targetType: from.type,
        targetProviderId: from.providerId,
        targetTitle: from.title,
        kind: link.kind,
        reversed: link.kind !== "same_franchise",
        franchise: link.universe,
      })
      .onConflictDoNothing();
  }
  linkCounts.suggested++;
}
console.info(
  `Links: ${linkCounts.suggested} ${write ? "suggested" : "to suggest"}, ${linkCounts.known} already linked or suggested` +
    (linkCounts.waiting > 0 ? `, ${linkCounts.waiting} waiting on titles not stored yet.` : "."),
);

if (failures.length > 0) {
  console.info("\nNot done:");
  for (const failure of failures) console.info(`  ${failure}`);
}
await db.$client.end();
if (write && failures.length > 0) process.exitCode = 1;
