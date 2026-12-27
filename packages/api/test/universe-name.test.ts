import { describe, expect, it } from "vitest";
import { commonName, franchiseNamed } from "../src/links/naming";

describe("commonName", () => {
  it.each([
    ["Dune", ["Dune", "Dune Messiah", "Children of Dune", "Dune", "Dune: Part Two"]],
    [
      "Harry Potter",
      [
        "Harry Potter and the Philosopher's Stone",
        "Harry Potter and the Deathly Hallows",
        "Harry Potter and the Deathly Hallows: Part 1",
        "Harry Potter and the Deathly Hallows: Part 2",
        "Harry Potter and the Goblet of Fire",
        "Harry Potter and the Half-Blood Prince",
        "Hogwarts Legacy",
      ],
    ],
    [
      "The Lord of the Rings",
      [
        "The Hobbit",
        "The Fellowship of the Ring",
        "The Two Towers",
        "The Return of the King",
        "The Lord of the Rings: The Fellowship of the Ring",
        "The Lord of the Rings: The Two Towers",
        "The Lord of the Rings: The Return of the King",
        "The Hobbit: An Unexpected Journey",
        "The Hobbit: The Desolation of Smaug",
        "Middle-earth: Shadow of Mordor",
        "The Lord of the Rings: The Rings of Power",
      ],
    ],
    [
      "Star Wars",
      [
        "Star Wars",
        "The Empire Strikes Back",
        "Return of the Jedi",
        "Star Wars: Episode I - The Phantom Menace",
        "Star Wars: Episode II - Attack of the Clones",
        "Rogue One: A Star Wars Story",
        "Andor",
      ],
    ],
    [
      "Jurassic Park",
      [
        "Jurassic Park",
        "The Lost World",
        "Jurassic Park",
        "The Lost World: Jurassic Park",
        "Jurassic Park III",
        "Jurassic World",
      ],
    ],
    ["Breaking Bad", ["Breaking Bad", "Better Call Saul", "El Camino: A Breaking Bad Movie"]],
    ["Blade Runner", ["Do Androids Dream of Electric Sheep?", "Blade Runner", "Blade Runner 2049"]],
    ["The Witcher", ["The last wish", "The Witcher", "The Witcher 2: Assassins of Kings"]],
    ["Game of Thrones", ["A Game of Thrones", "A Clash of Kings", "Game of Thrones"]],
    ["A Quiet Place", ["A Quiet Place", "A Quiet Place Part II"]],
    ["Super Mario Bros.", ["Super Mario Bros.", "The Super Mario Bros. Movie"]],
    ["Cyberpunk", ["Cyberpunk 2077", "Cyberpunk: Edgerunners"]],
    ["Fallout", ["Fallout: A Post Nuclear Role Playing Game", "Fallout 2", "Fallout"]],
    ["Shōgun", ["Shōgun", "Shōgun"]],
  ])("finds %s", (name, titles) => {
    expect(commonName(titles)).toBe(name);
  });

  it("finds none where the titles share nothing, or only an everyday word", () => {
    expect(commonName(["League of Legends", "Arcane"])).toBeNull();
    expect(commonName(["The Last Wish", "The Last Kingdom"])).toBeNull();
    expect(commonName(["World War Z", "World of Warcraft"])).toBeNull();
    expect(commonName(["Part 1", "Part 2"])).toBeNull();
    expect(commonName([])).toBeNull();
  });
});

describe("franchiseNamed", () => {
  it("takes the name most links give, without what kind of thing it is", () => {
    expect(franchiseNamed(["Dune series", "Dune", "Middle-earth"])).toBe("Dune");
    expect(franchiseNamed(["Goosebumps (franchise)"])).toBe("Goosebumps");
    expect(franchiseNamed(["A Song of Ice and Fire"])).toBe("A Song of Ice and Fire");
    expect(franchiseNamed([])).toBeNull();
  });
});
