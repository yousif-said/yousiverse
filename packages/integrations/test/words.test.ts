import { describe, expect, it } from "vitest";
import { editDistance, isLatin, shortened } from "../src/words";

describe("editDistance", () => {
  it("counts a letter added, dropped, or swapped for another, and two neighbours exchanged", () => {
    expect(editDistance("interstellar", "interstellar")).toBe(0);
    expect(editDistance("intersteller", "interstellar")).toBe(1);
    expect(editDistance("poter", "potter")).toBe(1);
    expect(editDistance("witcher", "wicher")).toBe(1);
    expect(editDistance("teh", "the")).toBe(1);
    expect(editDistance("kitten", "sitting")).toBe(3);
  });

  it("stops counting past the most it was asked to", () => {
    expect(editDistance("kitten", "sitting", 1)).toBe(2);
    expect(editDistance("a", "abcdefgh", 2)).toBe(3);
  });
});

describe("isLatin", () => {
  it("is true for names in the Latin alphabet, accents and punctuation included", () => {
    expect(isLatin("Kafka on the Shore")).toBe(true);
    expect(isLatin("Amélie: Le Fabuleux Destin, 2001")).toBe(true);
  });

  it("is false for a name in another script, in part or whole, and for no letters at all", () => {
    expect(isLatin("海辺のカフカ")).toBe(false);
    expect(isLatin("Фёдор Dostoevsky")).toBe(false);
    expect(isLatin("1984")).toBe(false);
  });
});

describe("shortened", () => {
  it("cuts the longest words to their first half, the later of two as long first", () => {
    expect(shortened("daddy daycare")).toEqual([
      { before: ["daddy"], start: "day", after: [] },
      { before: [], start: "dad", after: ["daycare"] },
    ]);
    expect(shortened("harry poter")).toEqual([
      { before: ["harry"], start: "pot", after: [] },
      { before: [], start: "har", after: ["poter"] },
    ]);
    expect(shortened("intersteller")).toEqual([{ before: [], start: "inters", after: [] }]);
  });

  it("offers at most two, and none for a text of short words", () => {
    expect(shortened("kafka on the shore by murakami")).toHaveLength(2);
    expect(shortened("up in the air")).toEqual([]);
    expect(shortened("   ")).toEqual([]);
  });
});
