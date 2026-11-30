import { describe, expect, it } from "vitest";
import { chosenFrom, forUsPath, wantedByLabel, withToggled } from "./for-us";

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
});

describe("wantedByLabel", () => {
  it("says when everyone wants it", () => {
    expect(wantedByLabel(["ada", "me"], true, "me")).toBe("You both want it");
    expect(wantedByLabel(["ada", "grace", "me"], true, "me")).toBe("All of you want it");
  });

  it("names who wants it otherwise, the viewer as You", () => {
    expect(wantedByLabel(["me"], false, "me")).toBe("You want it");
    expect(wantedByLabel(["ada"], false, "me")).toBe("ada wants it");
    expect(wantedByLabel(["ada", "me"], false, "me")).toBe("You and ada want it");
    expect(wantedByLabel(["ada", "grace"], false, "me")).toBe("ada and grace want it");
  });
});
