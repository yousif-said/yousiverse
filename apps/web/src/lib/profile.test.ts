import { describe, expect, it } from "vitest";
import {
  histogramLabel,
  isProfilePeopleSide,
  isProfileTab,
  profilePath,
  profilePeoplePath,
  shownFrom,
} from "./profile";

describe("profilePath", () => {
  it("leads to a profile, with its library filtered when asked", () => {
    expect(profilePath("ada")).toBe("/u/ada");
    expect(profilePath("ada", { type: "game" })).toBe("/u/ada?type=game");
    expect(profilePath("ada", { type: "movie", status: "finished" })).toBe(
      "/u/ada?type=movie&status=finished",
    );
  });
});

describe("a tab of a profile", () => {
  it("keeps the library at the profile's own address and names every other tab", () => {
    expect(profilePath("ada", { tab: "library" })).toBe("/u/ada");
    expect(profilePath("ada", { tab: "reviews" })).toBe("/u/ada?tab=reviews");
    expect(profilePath("ada", { tab: "reviews", show: 120 })).toBe("/u/ada?tab=reviews&show=120");
  });
});

describe("profilePeoplePath", () => {
  it("opens a profile with one of its lists of people over it", () => {
    expect(profilePeoplePath("ada", "followers")).toBe("/u/ada?people=followers");
    expect(profilePeoplePath("ada", "following")).toBe("/u/ada?people=following");
  });
});

describe("isProfilePeopleSide", () => {
  it("accepts the two lists of people and nothing else", () => {
    expect(isProfilePeopleSide("followers")).toBe(true);
    expect(isProfilePeopleSide("following")).toBe(true);
    expect(isProfilePeopleSide("friends")).toBe(false);
    expect(isProfilePeopleSide(undefined)).toBe(false);
  });
});

describe("shownFrom", () => {
  it("reads a longer list from an address and ignores anything else", () => {
    expect(shownFrom("120")).toBe(120);
    expect(shownFrom("999999")).toBe(3000);
    expect(shownFrom("60")).toBeUndefined();
    expect(shownFrom("many")).toBeUndefined();
    expect(shownFrom(undefined)).toBeUndefined();
  });
});

describe("isProfileTab", () => {
  it("accepts the four tabs and nothing else", () => {
    expect(["library", "reviews", "lists", "clubs"].every(isProfileTab)).toBe(true);
    expect(isProfileTab("followers")).toBe(false);
    expect(isProfileTab(undefined)).toBe(false);
    expect(isProfileTab(["reviews"])).toBe(false);
  });
});

describe("histogramLabel", () => {
  it("says how many ratings sit at each half point that has any", () => {
    const histogram = new Array<number>(21).fill(0);
    histogram[14] = 2;
    histogram[17] = 5;

    expect(histogramLabel(histogram)).toBe("Ratings from 0 to 10: 2 at 7, 5 at 8.5");
    expect(histogramLabel(new Array<number>(21).fill(0))).toBe("No ratings yet");
  });
});
