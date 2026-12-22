import type { CatalogSearchResult } from "@yousiverse/integrations/catalog";
import { describe, expect, it } from "vitest";
import { authorsNamed, folded, ranked } from "../src/catalog/search";

const title = (
  name: string,
  popularity = 0,
  authors?: string[],
  type: CatalogSearchResult["type"] = "movie",
): CatalogSearchResult => ({
  type,
  providerId: name,
  title: name,
  releaseDate: null,
  releaseYear: null,
  posterUrl: null,
  backdropUrl: null,
  popularity,
  authors,
});
const names = (results: CatalogSearchResult[]) => results.map((result) => result.title);

describe("ranked", () => {
  it("puts the name itself first, then names that start with it, then the rest", () => {
    const found = [title("Dune Messiah", 900), title("Children of Dune", 950), title("Dune", 900)];

    expect(names(ranked("dune", found))).toEqual(["Dune", "Dune Messiah", "Children of Dune"]);
  });

  it("puts the best known first among namesakes, and a well-known longer name before an unknown namesake", () => {
    const found = [title("Hades", 3), title("Hades", 900), title("Hades II", 5000)];

    expect(ranked("hades", found).map((result) => result.popularity)).toEqual([900, 5000, 3]);
  });

  it("never puts a longer name before a well-known title that has the name exactly", () => {
    const found = [title("Dune: Part Two", 10_000_000), title("Dune", 1_000)];

    expect(names(ranked("dune", found))).toEqual(["Dune", "Dune: Part Two"]);
  });

  it("gives every result a score, highest first", () => {
    const scores = ranked("dune", [title("Dune", 900), title("Dune Messiah", 900)]).map(
      (result) => result.score,
    );

    expect(scores[0]).toBeGreaterThan(scores[1] ?? 1);
    expect(scores.every((score) => score > 0 && score <= 1)).toBe(true);
  });

  it("ignores a leading article, capitals, accents, and punctuation", () => {
    const found = [title("Matrix", 4), title("The Matrix", 25_000), title("Amélie!", 1)];

    expect(names(ranked("matrix", found)).slice(0, 2)).toEqual(["The Matrix", "Matrix"]);
    expect(names(ranked("the MATRIX", found))[0]).toBe("The Matrix");
    expect(names(ranked("amelie", found))[0]).toBe("Amélie!");
  });

  it("compares how well known titles are across media, each on its own provider's scale", () => {
    const found = [
      title("Black Myth: Wukong", 300, undefined, "movie"),
      title("Black Myth: Wukong", 261, undefined, "game"),
      title("Black Myth: Wukong - Deluxe Edition", 0, undefined, "game"),
    ];

    expect(ranked("black myth wukong", found).map((result) => result.type)).toEqual([
      "game",
      "movie",
      "game",
    ]);
  });

  it("puts a well-known exact name in any medium above a partial match in another", () => {
    const found = [title("Dune Part Two", 9000), title("Dune", 4000, undefined, "book")];

    expect(names(ranked("dune", found))).toEqual(["Dune", "Dune Part Two"]);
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

describe("ranked, when what was typed is not quite the name", () => {
  const first = (query: string, found: CatalogSearchResult[]) => names(ranked(query, found))[0];

  it("reads words run together, or a name split in two, as the same name", () => {
    const found = [title("Daddy's Home", 5000), title("Daddy Day Care", 2000)];

    expect(first("daddy daycare", found)).toBe("Daddy Day Care");
    expect(first("eldenring", [title("Ring", 9000), title("Elden Ring", 900)])).toBe("Elden Ring");
    expect(first("spider man", [title("Spider", 900), title("Spider-Man", 900)])).toBe(
      "Spider-Man",
    );
  });

  it("forgives a slip or two of the keys, more in a longer name", () => {
    const found = [title("Interstellar Wars", 9000), title("Interstellar", 9000)];

    expect(first("intersteller", found)).toBe("Interstellar");
    expect(
      first("teh matrix", [title("Matrix Resurrections", 900), title("The Matrix", 900)]),
    ).toBe("The Matrix");
    expect(ranked("dane", [title("Dune", 900)])[0]?.score).toBeLessThan(0.35);
  });

  it("forgives a slip in the opening of a longer name", () => {
    const found = [title("Harry Brown", 9000), title("Harry Potter and the Goblet of Fire", 9000)];

    expect(first("harry poter", found)).toBe("Harry Potter and the Goblet of Fire");
  });

  it("takes a number as typed: a name without it is another title", () => {
    const found = [title("The Wicker Man", 9000), title("The Witcher 3: Wild Hunt", 40)];

    expect(first("the wicher 3", found)).toBe("The Witcher 3: Wild Hunt");
    expect(ranked("harry poter 2", [title("Harry Potter 3", 900)])[0]?.score).toBeLessThan(0.35);
    expect(first("toy story 3", [title("Toy Story", 9000), title("Toy Story 3", 900)])).toBe(
      "Toy Story 3",
    );
  });

  it("puts the name spelled right before the same name mistyped by one letter", () => {
    const found = [title("Interstella", 9000), title("Interstellar", 9000)];

    expect(first("interstellar", found)).toBe("Interstellar");
  });

  it("matches a title by any other name it goes by, a little behind the name shown", () => {
    const zelda = {
      ...title("The Legend of Zelda: Breath of the Wild", 2000, undefined, "game"),
      otherNames: ["BotW", "Zelda BotW"],
    };
    const amelie = {
      ...title("Amélie", 9000),
      otherNames: ["Le Fabuleux Destin d'Amélie Poulain"],
    };

    expect(first("botw", [title("Bow", 10), zelda])).toBe(zelda.title);
    expect(first("fabuleux destin", [title("Destiny", 10), amelie])).toBe("Amélie");
    const [shown, other] = ranked("botw", [title("BotW", 2000, undefined, "game"), zelda]);
    expect(shown?.title).toBe("BotW");
    expect(other?.score).toBeLessThan(shown?.score ?? 0);
  });
});

describe("folded", () => {
  const book = (providerId: string, name: string, author: string, readers: number) => ({
    ...title(name, readers, [author], "book"),
    providerId,
  });

  it("keeps one of each book, the copy most readers have, in the first one's place", () => {
    const found = [
      book("a", "Crime and Punishment", "Fyodor Dostoevsky", 19),
      book("b", "Piranesi", "Susanna Clarke", 900),
      book("c", "Crime and punishment", "Fyodor Dostoevsky", 3879),
      book("d", "Crime and Punishment", "Michael R. Katz", 6),
    ];

    expect(folded(found).map((result) => result.providerId)).toEqual(["c", "b", "d"]);
  });

  it("never folds two films or games that share a name, and keeps one of the same title", () => {
    const stored = { ...title("Hades", 0, undefined, "game"), providerId: "1" };
    const fromProvider = { ...title("Hades", 900, undefined, "game"), providerId: "1" };
    const namesake = { ...title("Hades", 3, undefined, "game"), providerId: "2" };

    expect(folded([fromProvider, namesake, stored])).toEqual([fromProvider, namesake]);
  });

  it("keeps one of a book whose stored copy names no author", () => {
    const fromProvider = book("OL1W", "Lord of the Flies", "William Golding", 900);
    const stored = { ...title("Lord of the Flies", 0, undefined, "book"), providerId: "OL1W" };

    expect(folded([fromProvider, stored])).toEqual([fromProvider]);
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
    expect(authorsNamed("clarke", books)).toEqual([
      { name: "Susanna Clarke", key: null },
      { name: "Arthur C. Clarke", key: null },
    ]);
    expect(authorsNamed("susanna cl", books)).toEqual([{ name: "Susanna Clarke", key: null }]);
  });

  it("gives each author's key where the search gave one", () => {
    const withKeys = [
      { ...title("Piranesi", 0, ["Susanna Clarke", "Someone Else"]), authorKeys: ["OL1A", "OL2A"] },
    ];
    expect(authorsNamed("else", withKeys)).toEqual([{ name: "Someone Else", key: "OL2A" }]);
  });

  it("names nobody for a search that is about a title", () => {
    expect(authorsNamed("piranesi", books)).toEqual([]);
    expect(authorsNamed("   ", books)).toEqual([]);
  });
});
