import { afterEach, describe, expect, it, vi } from "vitest";
import { ProviderError } from "../src/errors";
import { findAuthor, findBook, getAuthor, getBook, search } from "../src/open-library";
import { inEnglish, latinName, plainDescription, readableSubjects } from "../src/open-library/text";

describe("openLibrary.search", () => {
  it("returns books", async () => {
    expect(await search("piranesi")).toContainEqual({
      type: "book",
      providerId: "OL20893680W",
      title: "Piranesi",
      releaseYear: 2020,
      posterUrl: expect.stringMatching(/^https:\/\/covers\.openlibrary\.org\/b\/id\/\d+-M\.jpg$/),
      backdropUrl: null,
      authors: ["Susanna Clarke"],
      authorKeys: ["OL1387961A"],
      popularity: expect.any(Number),
      otherNames: [],
    });
  });

  it("returns nothing when no title matches", async () => {
    expect(await search("zzzzqqqqxxxx")).toEqual([]);
  });

  it("names a work filed in another script as its English edition does", async () => {
    // Open Library files this one as "海辺のカフカ" by "村上春樹".
    const [kafka] = await search("kafka on the shore");

    expect(kafka).toMatchObject({
      title: "Kafka on the Shore",
      authors: ["Haruki Murakami"],
      otherNames: ["海辺のカフカ"],
      posterUrl: expect.stringContaining("covers.openlibrary.org"),
    });
  });
});

describe("latinName", () => {
  it("chooses the spelling whose words are most often where it has them", () => {
    expect(
      latinName([
        "Ftodor Dostoevsky",
        "F. M. Dostoyevsky",
        "Fyodor Dostoevsky",
        "Dostoevsky, Fyodor",
        "Fedor Dostoevsky",
        "Fyodor Dostoyevsky",
        "Fyodor Mikhailovich Dostoevsky",
        "FYODOR DOSTOEVSKY",
        "Федор Михайлович Достоевский",
      ]),
    ).toBe("Fyodor Dostoevsky");
  });

  it("ends with the family name where a spelling marks it in capitals", () => {
    expect(
      latinName(["Murakami Haruki", "Murakami Kharuki", "MURAKAMI Haruki", "Haruki Murakami"]),
    ).toBe("Haruki Murakami");
  });

  it("has no answer when no spelling is in the Latin alphabet", () => {
    expect(latinName(["村上春樹", "무라카미 하루키"])).toBeNull();
    expect(latinName([])).toBeNull();
  });
});

describe("inEnglish", () => {
  const work = {
    title: "Преступление и наказание",
    author_name: ["Фёдор Достоевский"],
    author_alternative_name: ["Fyodor Dostoevsky", "Fyodor Dostoyevsky", "Fedor Dostoevsky"],
    editions: { docs: [{ title: "Crime and Punishment", language: ["eng"], cover_i: 7 }] },
  };

  it("takes the English edition's title and the Latin spelling of the author", () => {
    expect(inEnglish(work)).toEqual({
      title: "Crime and Punishment",
      authors: ["Fyodor Dostoevsky"],
      otherNames: ["Преступление и наказание"],
      coverId: 7,
    });
  });

  it("leaves a work already in the Latin alphabet as it is, keeping its edition's name to search by", () => {
    expect(
      inEnglish({
        title: "Cien años de soledad",
        author_name: ["Gabriel García Márquez"],
        author_alternative_name: ["Gabriel Garcia Marquez"],
        cover_i: 3,
        editions: { docs: [{ title: "One Hundred Years of Solitude", language: ["eng"] }] },
      }),
    ).toEqual({
      title: "Cien años de soledad",
      authors: ["Gabriel García Márquez"],
      otherNames: ["One Hundred Years of Solitude"],
      coverId: 3,
    });
  });

  it("keeps the name it has when no edition is in English and no spelling is Latin", () => {
    expect(
      inEnglish({
        ...work,
        author_alternative_name: [],
        editions: { docs: [{ title: "Schuld und Sühne", language: ["ger"] }] },
      }),
    ).toMatchObject({ title: work.title, authors: work.author_name });
  });
});

describe("openLibrary.getBook", () => {
  it("combines the work record with the search index", async () => {
    const book = await getBook("OL20893680W");

    expect(book).toMatchObject({
      providerId: "OL20893680W",
      title: "Piranesi",
      authors: ["Susanna Clarke"],
      releaseYear: 2020,
      releaseDate: null,
      posterUrl: expect.stringContaining("-L.jpg"),
    });
    expect(book.pageCount).toBeGreaterThan(100);
    expect(book.overview).toContain("Piranesi's house is no ordinary building");
    expect(book.overview).not.toContain("**");
    expect(book.genres).toContain("Labyrinths");
    expect(book.genres.some((genre) => genre.includes(":"))).toBe(false);
    expect(book.makers).toEqual([
      expect.objectContaining({ id: "OL1387961A", name: "Susanna Clarke", job: "author" }),
    ]);
  });

  it("follows a work that was merged into another", async () => {
    expect(await getBook("OL893415W")).toMatchObject({ providerId: "OL893414W", title: "Dune" });
  });

  it("takes a work that names itself as where it moved to as it is", async () => {
    expect(await getBook("OL82565W")).toMatchObject({
      providerId: "OL82565W",
      title: "Harry Potter and the Half-Blood Prince",
    });
  });

  it("reports an unknown work as not found", async () => {
    const error = await getBook("OL99999999999W").catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ProviderError);
    expect(error).toMatchObject({ provider: "open_library", kind: "not_found" });
  });

  it("reports an id that is not a work id as not found without calling the provider", async () => {
    await expect(getBook("../authors/OL1A")).rejects.toMatchObject({ kind: "not_found" });
  });
});

describe("openLibrary.getAuthor and findAuthor", () => {
  it("gives an author by their key, with their picture and their books in English", async () => {
    const author = await getAuthor("OL1387961A");

    expect(author).toMatchObject({ id: "OL1387961A", name: "Susanna Clarke", knownFor: "Author" });
    expect(author.photoUrl).toMatch(/^https:\/\/covers\.openlibrary\.org\/a\/id\/\d+-M\.jpg$/);
    expect(author.credits).toContainEqual(
      expect.objectContaining({ providerId: "OL20893680W", title: "Piranesi", roles: ["Author"] }),
    );
    // One of each book, and none that has no English edition.
    const titles = author.credits.map((book) => book.title);
    expect(new Set(titles).size).toBe(titles.length);
    expect(titles.some((title) => title.includes("Bay Norrell"))).toBe(false);
  });

  it("names an author whose record is in another script by the Latin spelling", async () => {
    // Open Library's record is "村上春樹", and most of his works are filed in Japanese.
    const author = await getAuthor("OL382524A");

    expect(author.name).toBe("Haruki Murakami");
    expect(author.credits.map((book) => book.title)).toEqual(
      expect.arrayContaining(["Kafka on the Shore", "Norwegian Wood", "1Q84"]),
    );
  });

  it("reports an unknown author as not found, and a key that is not one without asking", async () => {
    await expect(getAuthor("OL99999999999A")).rejects.toMatchObject({ kind: "not_found" });
    await expect(getAuthor("Susanna Clarke")).rejects.toMatchObject({ kind: "not_found" });
  });

  it("finds the key of the author a name means, or nobody", async () => {
    expect(await findAuthor("Susanna Clarke")).toBe("OL1387961A");
    expect(await findAuthor("Zzzzqqqqxxxx Nobody")).toBeNull();
  });
});

describe("plainDescription", () => {
  it("removes emphasis markers and keeps paragraphs", () => {
    expect(plainDescription("**Bold** and *italic*.\r\n\r\nSecond paragraph.")).toBe(
      "Bold and italic.\n\nSecond paragraph.",
    );
  });

  it("drops source notes and edition lists", () => {
    expect(
      plainDescription(
        "A desert planet. ([source][1])\n\n----------\nAlso contained in:\n\n - [Omnibus](https://example.com)\n\n[1]: https://example.com",
      ),
    ).toBe("A desert planet.");
  });

  it("keeps link text and drops the address", () => {
    expect(plainDescription("See [the sequel](https://example.com) next.")).toBe(
      "See the sequel next.",
    );
  });

  it("returns null for a missing or empty description", () => {
    expect(plainDescription(undefined)).toBeNull();
    expect(plainDescription("  ")).toBeNull();
  });
});

describe("readableSubjects", () => {
  it("drops compound headings and repeats", () => {
    expect(readableSubjects(["Fiction", "Fiction, general", "fiction", "Deserts"])).toEqual([
      "Fiction",
      "Deserts",
    ]);
  });

  it("drops machine tags and keeps at most six topics", () => {
    expect(
      readableSubjects([
        "form:novel",
        "Fiction",
        "nyt:fiction=2020-10-04",
        "a",
        "b",
        "c",
        "d",
        "e",
        "f",
      ]),
    ).toEqual(["Fiction", "a", "b", "c", "d", "e"]);
  });
});

describe("openLibrary.findBook", () => {
  it("finds a book by its ISBN", async () => {
    expect(await findBook({ isbn: "9781635575637", title: "Piranesi", author: null })).toEqual({
      type: "book",
      providerId: "OL20893680W",
      title: "Piranesi",
      releaseYear: 2020,
      posterUrl: expect.stringMatching(/^https:\/\/covers\.openlibrary\.org\//),
      backdropUrl: null,
    });
  });

  it("falls back to an exact title with its author when there is no usable ISBN", async () => {
    expect(await findBook({ isbn: null, title: "Dune", author: "Frank Herbert" })).toMatchObject({
      providerId: "OL893414W",
      title: "Dune",
    });
    expect(
      await findBook({ isbn: "not-an-isbn", title: "Piranesi", author: "Susanna Clarke" }),
    ).toMatchObject({ providerId: "OL20893680W" });
  });

  it("does not trust an ISBN that leads to a book with a different title", async () => {
    // Open Library files this made-up ISBN under an unrelated book.
    expect(
      await findBook({ isbn: "9780000000002", title: "Zzzzqqqqxxxx", author: "Nobody" }),
    ).toBeNull();
  });

  it("finds nothing rather than guess", async () => {
    expect(await findBook({ isbn: null, title: "Zzzzqqqqxxxx", author: null })).toBeNull();
  });

  describe("with answers made up for the test", () => {
    const docs = [
      { key: "/works/OL1W", title: "Persuasion", author_name: ["Jane Austen"] },
      { key: "/works/OL2W", title: "Persuasion", author_name: ["Someone Else"] },
    ];
    const answerWith = (found: typeof docs) => {
      vi.stubEnv("PROVIDER_FIXTURES", "false");
      vi.stubGlobal(
        "fetch",
        vi.fn(async () => Response.json({ numFound: found.length, docs: found })),
      );
    };

    afterEach(() => {
      vi.unstubAllEnvs();
      vi.unstubAllGlobals();
    });

    it("matches neither of two books with the same title when no author is given", async () => {
      answerWith(docs);
      expect(await findBook({ isbn: null, title: "Persuasion", author: null })).toBeNull();

      answerWith([...docs].reverse());
      expect(await findBook({ isbn: null, title: "Persuasion", author: null })).toBeNull();
    });

    it("accepts the one book with that title", async () => {
      answerWith(docs.slice(0, 1));

      expect(await findBook({ isbn: null, title: "persuasion", author: null })).toMatchObject({
        providerId: "OL1W",
      });
    });
  });
});
