import { describe, expect, it } from "vitest";
import { chosenFrom, forUsPath, seenFrom, wantedByLabel, withMeFrom, withToggled } from "./for-us";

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

describe("wantedByLabel", () => {
  it("says when everyone wants it", () => {
    expect(wantedByLabel(["ada", "me"], true, "me")).toBe("You both want it");
    expect(wantedByLabel(["ada", "grace", "me"], true, "me")).toBe("All of you want it");
    expect(wantedByLabel(["ada", "grace"], true, "me")).toBe("They both want it");
    expect(wantedByLabel(["ada", "grace", "linus"], true, "me")).toBe("They all want it");
    expect(wantedByLabel(["ada"], true, "me")).toBe("ada wants it");
  });

  it("names who wants it otherwise, the viewer as You", () => {
    expect(wantedByLabel(["me"], false, "me")).toBe("You want it");
    expect(wantedByLabel(["ada"], false, "me")).toBe("ada wants it");
    expect(wantedByLabel(["ada", "me"], false, "me")).toBe("You and ada want it");
    expect(wantedByLabel(["ada", "grace"], false, "me")).toBe("ada and grace want it");
  });
});
