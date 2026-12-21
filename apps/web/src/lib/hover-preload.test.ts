import { describe, expect, it } from "vitest";
import { mayPreload } from "./hover-preload";

describe("mayPreload", () => {
  it("never loads a page that can ask a provider just because a link was pointed at", () => {
    for (const path of [
      "/",
      "/movies/603",
      "/tv/1396/seasons/1/episodes/2",
      "/games/113112",
      "/books/OL20893680W",
      "/creators/person/525",
      "/search",
      "/discover",
      "/recommendations",
      "/for-us",
    ]) {
      expect(mayPreload(path), path).toBe(false);
    }
  });

  it("leaves out addresses that are not pages to open", () => {
    expect(mayPreload("/api/trpc")).toBe(false);
    expect(mayPreload("/settings/export")).toBe(false);
  });

  it("loads pages that only read what is stored, including ones that merely start alike", () => {
    for (const path of ["/library", "/lists/1", "/clubs/1", "/u/ada", "/settings", "/tvs"]) {
      expect(mayPreload(path), path).toBe(true);
    }
  });
});
