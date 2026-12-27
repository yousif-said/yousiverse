import { describe, expect, it } from "vitest";
import { returnTo } from "./return-to";

describe("returnTo", () => {
  it("keeps the tab a page was opened on, and nothing it was not told to keep", () => {
    expect(returnTo("/movies/603", { tab: "related", utm: "x" }, ["tab"])).toBe(
      "/movies/603?tab=related",
    );
    expect(returnTo("/tv/1", { season: "2", tab: ["a", "b"] }, ["tab", "season"])).toBe(
      "/tv/1?season=2",
    );
    expect(returnTo("/games/13", {}, ["tab"])).toBe("/games/13");
  });
});
