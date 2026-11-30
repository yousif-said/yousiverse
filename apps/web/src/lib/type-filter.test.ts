import { describe, expect, it } from "vitest";
import { toggledType, typesFrom, withTypes } from "./type-filter";

describe("type filter addresses", () => {
  it("reads the types named, in the usual order, and ignores anything else", () => {
    expect(typesFrom("book,movie,podcast,movie")).toEqual(["movie", "book"]);
    expect(typesFrom(undefined)).toEqual([]);
    expect(typesFrom(["movie"])).toEqual([]);
  });

  it("adds a type or takes it out", () => {
    expect(toggledType(["book"], "movie")).toEqual(["movie", "book"]);
    expect(toggledType(["movie", "book"], "movie")).toEqual(["book"]);
  });

  it("keeps the rest of the address", () => {
    expect(withTypes("/for-us?with=ada,grace", ["tv", "game"])).toBe(
      "/for-us?with=ada,grace&types=tv,game",
    );
    expect(withTypes("/for-us?with=ada&types=tv", [])).toBe("/for-us?with=ada");
    expect(withTypes("/youniverses/abc", [])).toBe("/youniverses/abc");
  });
});
