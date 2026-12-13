import { describe, expect, it } from "vitest";
import { isLibrarySort, libraryViewPath, progressLine } from "./library-view";

const TODAY = "2026-11-26";

describe("libraryViewPath", () => {
  it("keeps the addresses the library has always had for type and status", () => {
    expect(libraryViewPath()).toBe("/library");
    expect(libraryViewPath({ type: "game" })).toBe("/library?type=game");
    expect(libraryViewPath({ status: "finished" })).toBe("/library?status=finished");
    expect(libraryViewPath({ type: "game", status: "finished" })).toBe(
      "/library?type=game&status=finished",
    );
  });

  it("adds the order only when it is not the default", () => {
    expect(libraryViewPath({ sort: "recent" })).toBe("/library");
    expect(libraryViewPath({ sort: "rating" })).toBe("/library?sort=rating");
    expect(libraryViewPath({ type: "book", sort: "title" })).toBe("/library?type=book&sort=title");
  });

  it("recognizes only the orders the library offers", () => {
    expect(isLibrarySort("rating")).toBe(true);
    expect(isLibrarySort("year")).toBe(false);
  });
});

describe("progressLine", () => {
  const episode = {
    seasonNumber: 2,
    episodeNumber: 7,
    name: "Chikhai Bardo",
    inSeason: 10,
    watchedInSeason: 6,
  };
  const show = (next: (typeof episode & { airDate: string | null }) | null) =>
    ({ kind: "episodes", watched: 15, total: 19, next }) as const;

  it("names the next episode of a show, measured within its season", () => {
    expect(progressLine(show({ ...episode, airDate: "2026-11-20" }), TODAY)).toEqual({
      text: "Season 2, episode 7 is next",
      percent: 60,
    });
    // One that airs today is out.
    expect(progressLine(show({ ...episode, airDate: TODAY }), TODAY).text).toBe(
      "Season 2, episode 7 is next",
    );
  });

  it("says when an episode that is not out yet airs", () => {
    expect(progressLine(show({ ...episode, airDate: "2026-11-27" }), TODAY).text).toBe(
      "Season 2, episode 7 airs tomorrow",
    );
    expect(progressLine(show({ ...episode, airDate: "2026-11-29" }), TODAY).text).toBe(
      "Season 2, episode 7 airs Sunday",
    );
    expect(progressLine(show({ ...episode, airDate: "2026-12-20" }), TODAY).text).toBe(
      "Season 2, episode 7 airs in 24 days",
    );
    expect(progressLine(show({ ...episode, airDate: null }), TODAY).text).toBe(
      "Season 2, episode 7 has no date yet",
    );
  });

  it("says a show with nothing left to watch is caught up", () => {
    expect(progressLine(show(null), TODAY)).toEqual({ text: "All caught up", percent: 100 });
  });
});
