import { describe, expect, it } from "vitest";
import { byDay, type CalendarEntry, entryDetail } from "../src/lib/calendar";

const release = (date: string, type: "movie" | "game", platforms: string[] = []) =>
  ({ kind: "release", date, title: { type }, platforms }) as unknown as CalendarEntry;

const episodes = (count: number, lastEpisode: number | null, episodeName: string | null) =>
  ({
    kind: "episodes",
    date: "2026-03-02",
    title: { type: "tv" },
    seasonNumber: 2,
    firstEpisode: 3,
    lastEpisode,
    count,
    episodeName,
  }) as unknown as CalendarEntry;

describe("entryDetail", () => {
  it("says what comes out", () => {
    expect(entryDetail(release("2026-03-02", "movie"))).toBe("In theaters");
    expect(entryDetail(release("2026-03-02", "game", ["PC", "Switch 2"]))).toBe("PC, Switch 2");
    expect(entryDetail(episodes(1, 3, "Cold Harbor"))).toBe("Season 2, episode 3 · Cold Harbor");
    expect(entryDetail(episodes(1, 3, "Episode 3"))).toBe("Season 2, episode 3");
    expect(entryDetail(episodes(4, 6, null))).toBe("Season 2, episodes 3 to 6");
  });
});

describe("byDay", () => {
  it("puts what comes out on one day together", () => {
    const days = byDay([
      release("2026-03-02", "movie"),
      episodes(1, 3, null),
      release("2026-03-04", "game"),
    ]);
    expect(days.map((day) => [day.date, day.entries.length])).toEqual([
      ["2026-03-02", 2],
      ["2026-03-04", 1],
    ]);
  });
});
