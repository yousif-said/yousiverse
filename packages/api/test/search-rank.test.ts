import type { CatalogSearchResult } from "@yousiverse/integrations/catalog";
import { describe, expect, it } from "vitest";
import { authorsNamed, ranked } from "../src/catalog/search";

const title = (name: string, popularity = 0, authors?: string[]): CatalogSearchResult => ({
  type: "movie",
  providerId: name,
  title: name,
  releaseYear: null,
  posterUrl: null,
  backdropUrl: null,
  popularity,
  authors,
});
const names = (results: CatalogSearchResult[]) => results.map((result) => result.title);

describe("ranked", () => {
  it("puts the name itself first, then names that start with it, then the rest", () => {
    const found = [title("Dune Messiah", 900), title("Children of Dune", 950), title("Dune", 10)];

    expect(names(ranked("dune", found))).toEqual(["Dune", "Dune Messiah", "Children of Dune"]);
  });

  it("puts the best known first among names that match equally well", () => {
    const found = [title("Hades", 3), title("Hades", 900), title("Hades II", 5000)];

    expect(ranked("hades", found).map((result) => result.popularity)).toEqual([900, 3, 5000]);
  });

  it("ignores a leading article, capitals, accents, and punctuation", () => {
    const found = [title("Matrix", 4), title("The Matrix", 25_000), title("Amélie!", 1)];

    expect(names(ranked("matrix", found)).slice(0, 2)).toEqual(["The Matrix", "Matrix"]);
    expect(names(ranked("the MATRIX", found))[0]).toBe("The Matrix");
    expect(names(ranked("amelie", found))[0]).toBe("Amélie!");
  });

  it("keeps the provider's own order where nothing tells two results apart", () => {
    const found = [title("First"), title("Second"), title("Third")];

    expect(names(ranked("zzz", found))).toEqual(["First", "Second", "Third"]);
  });

  it("matches words typed in part: every word must begin a word of the name", () => {
    const found = [title("Lord of Light", 50), title("The Lord of the Rings", 9000)];

    expect(names(ranked("lord rin", found))[0]).toBe("The Lord of the Rings");
  });
});

describe("authorsNamed", () => {
  const books = [
    title("Piranesi", 0, ["Susanna Clarke"]),
    title("Jonathan Strange", 0, ["Susanna Clarke"]),
    title("Clarke on Clarke", 0, ["Arthur C. Clarke"]),
    title("Other", 0, ["Someone Else"]),
  ];

  it("names the authors whose name holds every word typed, most books first", () => {
    expect(authorsNamed("clarke", books)).toEqual(["Susanna Clarke", "Arthur C. Clarke"]);
    expect(authorsNamed("susanna cl", books)).toEqual(["Susanna Clarke"]);
  });

  it("names nobody for a search that is about a title", () => {
    expect(authorsNamed("piranesi", books)).toEqual([]);
    expect(authorsNamed("   ", books)).toEqual([]);
  });
});
