import { db } from "@yousiverse/db";
import { creatorCredits, creators, media, mediaCredits, users } from "@yousiverse/db/schema";
import * as openLibrary from "@yousiverse/integrations/open-library";
import * as tmdb from "@yousiverse/integrations/tmdb";
import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ensureImported } from "../src/catalog/import";
import { signedIn, signedInAs } from "./helpers";

const MATRIX = "603";
const _RELOADED = "604";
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

describe("creators.featured", () => {
  const reviewer = () => signedInAs("Reviewer");

  it("lists the creators a reviewer chose, the same for everyone, with the viewer's own progress", async () => {
    const { caller: asReviewer } = await reviewer();
    const ada = await signedInAs("Ada");
    const grace = await signedInAs("Grace");
    const matrix = await ada.caller.media.movie({ providerId: MATRIX });
    await ada.caller.ratings.save({ target: { mediaId: matrix.id }, value: 36 });

    expect(await ada.caller.creators.featured()).toEqual([]);

    await asReviewer.creators.feature({ kind: "person", id: LANA });
    await asReviewer.creators.feature({ kind: "author", id: CLARKE });

    const forAda = await ada.caller.creators.featured();
    expect(forAda.map((creator) => creator.name)).toEqual(["Lana Wachowski", "Susanna Clarke"]);
    const lana = forAda.find((creator) => creator.id === LANA);
    expect(lana).toMatchObject({ kind: "person", finished: 1 });
    expect(lana?.titles).toBeGreaterThan(3);
    expect(lana?.artwork.length).toBeGreaterThan(0);
    expect(lana?.artwork.length).toBeLessThanOrEqual(4);
    expect(lana?.artwork.every((title) => title.posterUrl !== null)).toBe(true);

    const forGrace = await grace.caller.creators.featured();
    expect(forGrace.map((creator) => creator.id)).toEqual([LANA, CLARKE]);
    expect(forGrace.find((creator) => creator.id === LANA)).toMatchObject({
      titles: lana?.titles,
      finished: 0,
    });
  });

  it("stops listing a creator a reviewer removes, and keeps their page", async () => {
    const { caller: asReviewer } = await reviewer();
    await asReviewer.creators.feature({ kind: "person", id: LANA });
    expect(await signedIn.creators.get({ kind: "person", id: LANA })).toMatchObject({
      isFeatured: true,
    });

    await asReviewer.creators.unfeature({ kind: "person", id: LANA });

    expect(await signedIn.creators.featured()).toEqual([]);
    expect(await signedIn.creators.get({ kind: "person", id: LANA })).toMatchObject({
      isFeatured: false,
      name: "Lana Wachowski",
    });
  });

  it("lets only reviewers choose", async () => {
    const ada = await signedInAs("Ada");

    await expect(ada.caller.creators.feature({ kind: "person", id: LANA })).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    await expect(ada.caller.creators.unfeature({ kind: "person", id: LANA })).rejects.toMatchObject(
      { code: "FORBIDDEN" },
    );
  });

  it("refuses a creator the provider does not know", async () => {
    const { caller: asReviewer } = await reviewer();

    await expect(
      asReviewer.creators.feature({ kind: "person", id: "999999999" }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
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

describe("library.ensure", () => {
  it("imports a catalog title and returns its mediaId without adding it to the library", async () => {
    const ada = await signedInAs("Ada");

    const { mediaId } = await ada.caller.library.ensure({ type: "movie", providerId: MATRIX });

    expect(mediaId).toBeTruthy();
    expect(await ada.caller.library.entry({ mediaId })).toBeNull();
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
