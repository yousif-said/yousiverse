import { describe, expect, it } from "vitest";
import { chosenFrom, forUsPath, seenFrom, wantedByWords, withMeFrom, withToggled } from "./for-us";

describe("chosenFrom", () => {
  it("reads the friends named in the address, each once, in lowercase", () => {
    expect(chosenFrom("ada,Grace, ada,,linus")).toEqual(["ada", "grace", "linus"]);
    expect(chosenFrom(undefined)).toEqual([]);
    expect(chosenFrom(["ada", "grace"])).toEqual([]);
  });

  it("stops at five friends", () => {
    expect(chosenFrom("a,b,c,d,e,f,g")).toEqual(["a", "b", "c", "d", "e"]);
  });
});

describe("forUsPath and withToggled", () => {
  it("names the chosen friends in the address, and nothing when nobody is chosen", () => {
    expect(forUsPath([])).toBe("/for-us");
    expect(forUsPath(["ada", "grace"])).toBe("/for-us?with=ada,grace");
  });

  it("adds a friend who is not chosen and takes out one who is", () => {
    expect(withToggled(["ada"], "grace")).toBe("/for-us?with=ada,grace");
    expect(withToggled(["ada", "grace"], "ada")).toBe("/for-us?with=grace");
    expect(withToggled(["ada"], "ada")).toBe("/for-us");
  });

  it("keeps the chosen release years in the address", () => {
    expect(forUsPath(["ada"], true, { era: "1990s" })).toBe("/for-us?with=ada&era=1990s");
  });

  it("says so in the address when the person leaves themselves out", () => {
    expect(forUsPath(["ada"], false)).toBe("/for-us?with=ada&me=0");
    expect(forUsPath([], false)).toBe("/for-us?me=0");
    expect(withToggled(["ada"], "grace", false)).toBe("/for-us?with=ada,grace&me=0");
    expect(withMeFrom(undefined)).toBe(true);
    expect(withMeFrom("0")).toBe(false);
  });

  it("keeps the genre and what they have seen while the group changes", () => {
    const filters = { genre: "science-fiction", seen: true };
    expect(forUsPath(["ada"], true, filters)).toBe("/for-us?with=ada&genre=science-fiction&seen=1");
    expect(forUsPath(["ada"], true, { seen: false })).toBe("/for-us?with=ada");
    expect(withToggled(["ada"], "grace", false, filters)).toBe(
      "/for-us?with=ada,grace&me=0&genre=science-fiction&seen=1",
    );
    expect(seenFrom("1")).toBe(true);
    expect(seenFrom(undefined)).toBe(false);
  });
});

describe("wantedByWords", () => {
  it("says when everyone wants it", () => {
    const all = (words: string) => ({ usernames: [], words });
    expect(wantedByWords(["ada", "me"], true, "me")).toEqual(all("You both want it"));
    expect(wantedByWords(["ada", "grace", "me"], true, "me")).toEqual(all("All of you want it"));
    expect(wantedByWords(["ada", "grace"], true, "me")).toEqual(all("They both want it"));
    expect(wantedByWords(["ada", "grace", "linus"], true, "me")).toEqual(all("They all want it"));
  });

  it("names who wants it otherwise, the viewer first", () => {
    const named = (usernames: string[], words: string) => ({ usernames, words });
    expect(wantedByWords(["ada"], true, "me")).toEqual(named(["ada"], " wants it"));
    expect(wantedByWords(["me"], false, "me")).toEqual(named(["me"], " want it"));
    expect(wantedByWords(["ada"], false, "me")).toEqual(named(["ada"], " wants it"));
    expect(wantedByWords(["ada", "me"], false, "me")).toEqual(named(["me", "ada"], " want it"));
    expect(wantedByWords(["ada", "grace"], false, "me")).toEqual(
      named(["ada", "grace"], " want it"),
    );
  });
});
