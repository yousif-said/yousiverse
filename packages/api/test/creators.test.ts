import { db } from "@yousiverse/db";
import {
  creatorCredits,
  creators,
  libraryEntries,
  media,
  mediaCredits,
  users,
} from "@yousiverse/db/schema";
import * as openLibrary from "@yousiverse/integrations/open-library";
import * as tmdb from "@yousiverse/integrations/tmdb";
import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ensureImported } from "../src/catalog/import";
import { signedIn, signedInAs } from "./helpers";

const MATRIX = "603";
const RELOADED = "604";
const SEVERANCE = "95396";
const PIRANESI = "OL20893680W";
const LANA = "9340";
const CLARKE = "OL1387961A";
const MURAKAMI = "OL382524A";

beforeEach(async () => {
  await db.delete(media);
  await db.delete(creators);
  await db.delete(users);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("creators.get", () => {
  it("lists what a person made, with the viewer's own status and rating on each", async () => {
    const ada = await signedInAs("Ada");
    const { id } = await ada.caller.media.movie({ providerId: MATRIX });
    await ada.caller.ratings.save({ target: { mediaId: id }, value: 34 });
    const titlesStored = await db.$count(media);

    const person = await ada.caller.creators.get({ kind: "person", id: LANA });

    expect(person).toMatchObject({ kind: "person", id: LANA, name: "Lana Wachowski" });
    expect(person.knownFor).toBe("Directing");
    expect(person.credits.find((credit) => credit.providerId === MATRIX)).toMatchObject({
      title: "The Matrix",
      status: "finished",
      rating: 34,
    });
    expect(person.credits.filter((credit) => credit.status !== null)).toHaveLength(1);
    // Looking at what someone made stores none of it as titles.
    expect(await db.$count(media)).toBe(titlesStored);
  });

  it("puts the newest first", async () => {
    const { credits } = await signedIn.creators.get({ kind: "person", id: LANA });
    const dated = credits.flatMap((credit) => credit.releaseDate ?? []);

    expect(dated.length).toBeGreaterThan(3);
    expect(dated).toEqual([...dated].sort().reverse());
  });

  it("asks the provider once, then reads the stored copy", async () => {
    const getPerson = vi.spyOn(tmdb, "getPerson");

    await signedIn.creators.get({ kind: "person", id: LANA });
    await signedIn.creators.get({ kind: "person", id: LANA });

    expect(getPerson).toHaveBeenCalledTimes(1);
    const [stored] = await db.select().from(creators).where(eq(creators.providerId, LANA));
    expect(stored?.syncedAt).toBeInstanceOf(Date);
  });

  it("refreshes a creator fetched over a month ago, replacing what they made", async () => {
    await signedIn.creators.get({ kind: "person", id: LANA });
    const [stored] = await db.select().from(creators).where(eq(creators.providerId, LANA));
    const before = await db.$count(creatorCredits);
    await db
      .update(creators)
      .set({ syncedAt: new Date(Date.now() - 31 * 24 * 60 * 60 * 1000) })
      .where(eq(creators.providerId, LANA));
    const getPerson = vi.spyOn(tmdb, "getPerson");

    await signedIn.creators.get({ kind: "person", id: LANA });

    expect(getPerson).toHaveBeenCalledTimes(1);
    expect(await db.$count(creatorCredits)).toBe(before);
    const [after] = await db.select().from(creators).where(eq(creators.providerId, LANA));
    expect(after?.id).toBe(stored?.id);
  });

  it("answers NOT_FOUND for nobody, and refuses an id that is not one", async () => {
    await expect(signedIn.creators.get({ kind: "person", id: "999999999" })).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    await expect(
      signedIn.creators.get({ kind: "person", id: "9340/../603" }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(
      signedIn.creators.get({ kind: "author", id: "OL99999999999A" }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(
      signedIn.creators.get({ kind: "author", id: "Susanna Clarke" }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });

  it("finds an author by their key, with their picture and books", async () => {
    const author = await signedIn.creators.get({ kind: "author", id: CLARKE });

    expect(author).toMatchObject({ kind: "author", name: "Susanna Clarke", knownFor: "Author" });
    expect(author.photoUrl).toMatch(/^https:\/\/covers\.openlibrary\.org\/a\/id\/\d+-M\.jpg$/);
    expect(author.credits).toContainEqual(
      expect.objectContaining({ type: "book", providerId: PIRANESI, status: null, rating: null }),
    );
  });

  it("names an author filed under another script as an English reader does", async () => {
    const author = await signedIn.creators.get({ kind: "author", id: MURAKAMI });

    expect(author.name).toBe("Haruki Murakami");
    expect(author.credits.map((book) => book.title)).toContain("Kafka on the Shore");
  });
});

describe("creators.ofTitle", () => {
  it("names a movie's directors, then its leading cast with who they play", async () => {
    const { id } = await signedIn.media.movie({ providerId: MATRIX });

    const makers = await signedIn.creators.ofTitle({ mediaId: id });

    expect(makers.filter((maker) => maker.job === "director").map((maker) => maker.name)).toEqual(
      expect.arrayContaining(["Lana Wachowski", "Lilly Wachowski"]),
    );
    const cast = makers.filter((maker) => maker.job === "cast");
    expect(cast[0]).toMatchObject({ kind: "person", name: "Keanu Reeves", character: "Neo" });
    expect(cast.length).toBeLessThanOrEqual(12);
    expect(makers.findIndex((maker) => maker.job === "director")).toBeLessThan(
      makers.findIndex((maker) => maker.job === "cast"),
    );
  });

  it("names whoever created a show", async () => {
    const { id } = await signedIn.media.tvShow({ providerId: SEVERANCE });

    const makers = await signedIn.creators.ofTitle({ mediaId: id });

    expect(makers[0]).toMatchObject({ job: "creator", name: "Dan Erickson" });
    expect(makers.some((maker) => maker.job === "cast")).toBe(true);
  });

  it("gives a book's author by their key", async () => {
    const { id } = await signedIn.media.book({ providerId: PIRANESI });

    expect(await signedIn.creators.ofTitle({ mediaId: id })).toEqual([
      expect.objectContaining({
        kind: "author",
        id: CLARKE,
        name: "Susanna Clarke",
        job: "author",
      }),
    ]);
  });

  it("keeps one set of credits however often a title is fetched", async () => {
    const id = await ensureImported(db, { type: "movie", providerId: MATRIX });
    const before = await db.$count(mediaCredits, eq(mediaCredits.mediaId, id));

    await ensureImported(db, { type: "movie", providerId: MATRIX }, { maxAgeMs: 0 });

    expect(before).toBeGreaterThan(5);
    expect(await db.$count(mediaCredits, eq(mediaCredits.mediaId, id))).toBe(before);
  });

  it("keeps an author's picture when a book names them again without one", async () => {
    await signedIn.creators.get({ kind: "author", id: CLARKE });
    await signedIn.media.book({ providerId: PIRANESI });

    const [author] = await db.select().from(creators).where(eq(creators.providerId, CLARKE));
    expect(author?.photoUrl).toMatch(/covers\.openlibrary\.org\/a\/id/);
  });

  it("fetches a title stored before credits were kept when its page is next opened", async () => {
    const ref = { type: "movie" as const, providerId: MATRIX };
    const id = await ensureImported(db, ref);
    await db.delete(mediaCredits);
    await db.update(media).set({ creditedAt: null }).where(eq(media.id, id));
    const tasks: (() => Promise<void>)[] = [];
    const later = (task: () => Promise<void>) => void tasks.push(task);

    // A job or an import leaves it be; a page fetches it after the response.
    await ensureImported(db, ref);
    expect(tasks).toHaveLength(0);
    expect(await ensureImported(db, ref, { later })).toBe(id);
    expect(await db.$count(mediaCredits)).toBe(0);
    await Promise.all(tasks.map((task) => task()));

    expect(await db.$count(mediaCredits)).toBeGreaterThan(5);
    const [stored] = await db.select().from(media).where(eq(media.id, id));
    expect(stored?.creditedAt).toBeInstanceOf(Date);
  });
});

describe("creators.mine", () => {
  it("lists the creators credited on three or more of the viewer's titles", async () => {
    const ada = await signedInAs("Ada");
    const grace = await signedInAs("Grace");
    const matrix = await ada.caller.media.movie({ providerId: MATRIX });
    const reloaded = await ada.caller.media.movie({ providerId: RELOADED });
    await ada.caller.ratings.save({ target: { mediaId: matrix.id }, value: 36 });
    await ada.caller.library.save({ mediaId: reloaded.id, status: "want" });

    // Two titles are not enough.
    expect(await ada.caller.creators.mine()).toEqual([]);

    const [third] = await db
      .insert(media)
      .values({ type: "movie", title: "A Third Film", provider: "tmdb", providerId: "900001" })
      .returning();
    const [lana] = await db.select().from(creators).where(eq(creators.providerId, LANA));
    if (!third || !lana) throw new Error("The test's third film was not set up.");
    await db
      .insert(mediaCredits)
      .values({ mediaId: third.id, creatorId: lana.id, job: "director", position: 0 });
    await db
      .insert(libraryEntries)
      .values({ userId: ada.user.id, mediaId: third.id, status: "want", visibility: "public" });

    const mine = await ada.caller.creators.mine();
    expect(mine.find((creator) => creator.id === LANA)).toMatchObject({
      kind: "person",
      name: "Lana Wachowski",
      titles: 3,
      finished: 1,
    });
    // Credited twice on one film (director and writer) still counts that film once.
    expect(mine.every((creator) => creator.titles >= 3)).toBe(true);
    // Someone else's library is not counted.
    expect(await grace.caller.creators.mine()).toEqual([]);
  });
});

describe("creators.authorNamed", () => {
  it("finds an author the app holds, without asking the provider", async () => {
    await signedIn.media.book({ providerId: PIRANESI });
    const findAuthor = vi.spyOn(openLibrary, "findAuthor");

    expect(await signedIn.creators.authorNamed({ name: "susanna clarke" })).toEqual({
      key: CLARKE,
    });
    expect(findAuthor).not.toHaveBeenCalled();
  });

  it("asks the provider for a name it does not hold, and answers null for nobody", async () => {
    expect(await signedIn.creators.authorNamed({ name: "Susanna Clarke" })).toEqual({
      key: CLARKE,
    });
    expect(await signedIn.creators.authorNamed({ name: "Zzzzqqqqxxxx Nobody" })).toEqual({
      key: null,
    });
  });
});

describe("library.wantFound", () => {
  it("stores a title by its provider's id and puts it on the want list", async () => {
    const ada = await signedInAs("Ada");

    const { mediaId } = await ada.caller.library.wantFound({ type: "movie", providerId: MATRIX });

    expect(await ada.caller.library.entry({ mediaId })).toMatchObject({ status: "want" });
  });

  it("leaves a title already in the library as it is", async () => {
    const ada = await signedInAs("Ada");
    const { id } = await ada.caller.media.movie({ providerId: MATRIX });
    await ada.caller.ratings.save({ target: { mediaId: id }, value: 30 });

    await ada.caller.library.wantFound({ type: "movie", providerId: MATRIX });

    expect(await ada.caller.library.entry({ mediaId: id })).toMatchObject({ status: "finished" });
  });

  it("answers NOT_FOUND for a title its provider does not have", async () => {
    const ada = await signedInAs("Ada");
    await expect(
      ada.caller.library.wantFound({ type: "movie", providerId: "999999999" }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});
