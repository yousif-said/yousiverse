import { db } from "@yousiverse/db";
import { discoverChecks, discoverTitles, media, users } from "@yousiverse/db/schema";
import { ProviderError } from "@yousiverse/integrations/errors";
import { SHELVES_RECORDED_ON } from "@yousiverse/integrations/fixtures/recorded";
import * as tmdb from "@yousiverse/integrations/tmdb";
import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  DAILY_SHELVES,
  ensureShelves,
  runDiscoverRefresh,
  shelfKey,
  shelvesOf,
} from "../src/discover/shelves";
import type { StepRunner } from "../src/step-runner";
import { anonymous, signedInAs } from "./helpers";

const runNow: StepRunner = (_name, work) => work();

beforeEach(async () => {
  await db.delete(discoverTitles);
  await db.delete(discoverChecks);
  await db.delete(media);
  await db.delete(users);
  vi.useFakeTimers({ now: new Date(`${SHELVES_RECORDED_ON}T17:00:00Z`), toFake: ["Date"] });
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("Discover's shelves", () => {
  it("names each shelf, leaves books out of coming soon, and a genre out of media without it", () => {
    expect(shelfKey({ kind: "trending", type: "movie" })).toBe("trending:movie");
    expect(shelfKey({ kind: "acclaimed", type: "game", genre: "Shooter" })).toBe(
      "acclaimed:game:shooter",
    );
    expect(shelvesOf("soon", ["movie", "book"]).map(shelfKey)).toEqual(["soon:movie"]);
    expect(shelvesOf("trending", ["movie", "tv", "game", "book"], "Shooter").map(shelfKey)).toEqual(
      ["trending:game:shooter"],
    );
    expect(DAILY_SHELVES).toHaveLength(15);
  });

  it("the daily job stores every usual shelf, one step each, without adding to the catalog", async () => {
    const steps: string[] = [];
    const counted: StepRunner = (name, work) => {
      steps.push(name);
      return work();
    };

    expect(await runDiscoverRefresh(db, counted)).toEqual({ refreshed: 15, failed: 0 });

    expect(steps).toHaveLength(15);
    expect(new Set(steps).size).toBe(15);
    expect(steps).toContain("refresh trending:movie");
    expect(await db.select().from(discoverChecks)).toHaveLength(15);
    const stored = await db
      .select()
      .from(discoverTitles)
      .where(eq(discoverTitles.shelf, "soon:movie"));
    expect(stored.length).toBeGreaterThan(5);
    expect(stored.every((title) => (title.releaseDate ?? "") > SHELVES_RECORDED_ON)).toBe(true);
    expect(await db.select().from(media)).toHaveLength(0);
  });

  it("keeps yesterday's shelf when its provider fails, and says how many failed", async () => {
    await runDiscoverRefresh(db, runNow);
    const before = await db.select().from(discoverTitles).where(eq(discoverTitles.shelf, "new:tv"));
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(tmdb, "getShelf").mockRejectedValue(new ProviderError("tmdb", "unavailable", "down"));

    expect(await runDiscoverRefresh(db, runNow)).toEqual({ refreshed: 7, failed: 8 });

    const after = await db.select().from(discoverTitles).where(eq(discoverTitles.shelf, "new:tv"));
    expect(after.map((title) => title.providerId)).toEqual(before.map((title) => title.providerId));
  });

  it("asks a provider for a shelf once a day, not on every visit", async () => {
    const getShelf = vi.spyOn(tmdb, "getShelf");
    const shelves = shelvesOf("trending", ["movie"]);

    expect(await ensureShelves(db, shelves, SHELVES_RECORDED_ON)).toBe(true);
    expect(await ensureShelves(db, shelves, SHELVES_RECORDED_ON)).toBe(true);
    expect(getShelf).toHaveBeenCalledTimes(1);

    vi.setSystemTime(new Date(Date.now() + 25 * 60 * 60 * 1000));
    await ensureShelves(db, shelves, SHELVES_RECORDED_ON);
    expect(getShelf).toHaveBeenCalledTimes(2);
  });
});

describe("discover.shelf", () => {
  it("needs signing in", async () => {
    await expect(anonymous.discover.shelf({ kind: "trending" })).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });
    await expect(anonymous.discover.genres({})).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });

  it("stores a shelf once when two requests ask for it at the same moment", async () => {
    const { caller } = await signedInAs("Ada");

    const [one, other] = await Promise.all([
      caller.discover.shelf({ kind: "trending" }),
      caller.discover.shelf({ kind: "trending" }),
    ]);

    expect(one.titles).toHaveLength(20);
    expect(other.titles).toHaveLength(20);
  });

  it("goes on to further pages: first what is held, then the provider's next page", async () => {
    const { caller } = await signedInAs("Ada");
    const getShelf = vi.spyOn(tmdb, "getShelf");
    const key = (title: { type: string; providerId: string }) =>
      `${title.type}:${title.providerId}`;

    const first = await caller.discover.shelf({ kind: "trending" });
    const second = await caller.discover.shelf({ kind: "trending", page: 2 });
    expect(first.more).toBe(true);
    expect(second.titles).toHaveLength(20);
    expect(second.titles.map(key).filter((id) => first.titles.map(key).includes(id))).toEqual([]);
    expect(getShelf.mock.calls.every(([, , asked]) => (asked.page ?? 1) === 1)).toBe(true);

    const movies = await caller.discover.shelf({ kind: "trending", type: "movie" });
    const more = await caller.discover.shelf({ kind: "trending", type: "movie", page: 2 });
    expect(getShelf).toHaveBeenCalledWith(
      "movie",
      "trending",
      expect.objectContaining({ page: 2 }),
    );
    expect(more.titles.length).toBeGreaterThan(10);
    expect(more.titles.map(key).filter((id) => movies.titles.map(key).includes(id))).toEqual([]);
    await expect(caller.discover.shelf({ kind: "trending", page: 6 })).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });
  });

  it("mixes every medium on a shelf of all of them, and marks what is in the viewer's library", async () => {
    const { caller } = await signedInAs("Ada");

    const { titles, incomplete } = await caller.discover.shelf({ kind: "trending" });

    expect(incomplete).toBe(false);
    expect(titles).toHaveLength(20);
    expect(new Set(titles.slice(0, 4).map((title) => title.type))).toEqual(
      new Set(["movie", "tv", "game", "book"]),
    );
    expect(titles.every((title) => title.status === null)).toBe(true);

    const first = titles[0];
    if (!first) throw new Error("The shelf is empty.");
    const [stored] = await db
      .insert(media)
      .values({
        type: first.type,
        title: first.title,
        provider: "tmdb",
        providerId: first.providerId,
      })
      .returning({ id: media.id });
    await caller.library.save({ mediaId: stored?.id ?? "", status: "want" });
    const again = await caller.discover.shelf({ kind: "trending" });
    expect(again.titles[0]).toMatchObject({ providerId: first.providerId, status: "want" });
  });

  it("keeps to one medium, and to one genre, fetched the first time it is asked for", async () => {
    const { caller } = await signedInAs("Ada");

    const games = await caller.discover.shelf({ kind: "acclaimed", type: "game" });
    expect(games.titles.length).toBeGreaterThan(10);
    expect(games.titles.every((title) => title.type === "game")).toBe(true);

    const sciFi = await caller.discover.shelf({
      kind: "acclaimed",
      type: "movie",
      genre: "science-fiction",
    });
    expect(sciFi.incomplete).toBe(false);
    expect(sciFi.titles.length).toBeGreaterThan(5);
    expect(sciFi.titles.every((title) => title.genres.includes("Science Fiction"))).toBe(true);

    expect(
      await caller.discover.shelf({ kind: "trending", type: "movie", genre: "shooter" }),
    ).toEqual({ titles: [], incomplete: false, more: false });
    await expect(
      caller.discover.shelf({ kind: "trending", genre: "no-such" }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });

  it("says a shelf is incomplete when a provider cannot be reached, and shows the rest", async () => {
    const { caller } = await signedInAs("Ada");
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(tmdb, "getShelf").mockRejectedValue(new ProviderError("tmdb", "unavailable", "down"));

    const { titles, incomplete } = await caller.discover.shelf({ kind: "trending" });

    expect(incomplete).toBe(true);
    expect(new Set(titles.map((title) => title.type))).toEqual(new Set(["game", "book"]));
  });

  it("lists the genres there are shelves of, for one medium or for any", async () => {
    const { caller } = await signedInAs("Ada");

    const all = await caller.discover.genres({});
    const games = await caller.discover.genres({ type: "game" });

    expect(all[0]).toBe("Action");
    expect(games).toContain("Shooter");
    expect(games).not.toContain("Horror");
  });
});
