import { genreSlug } from "@yousiverse/api/words";
import { GenreMenu } from "./genre-menu";

type Props = {
  /** The genres there are among what the page lists, by name. */
  genres: string[];
  /** The genre the address names (`?genre=`), as it is written there. */
  chosen: string | undefined;
  /** The page's address narrowed to a genre, or to none. */
  hrefFor: (genre: string | undefined) => string;
};

/** The genres these titles have between them, by name: what a filter of them can offer. */
export function genresIn(titles: { genres: string[] }[]): string[] {
  return [...new Set(titles.flatMap((title) => title.genres))].sort((a, b) => a.localeCompare(b));
}

/** The genre a page's address names, by name, if what the page lists has it. */
export function genreNamed(genres: string[], slug: string | undefined): string | undefined {
  return genres.find((genre) => genreSlug(genre) === slug);
}

/**
 * A page's genre filter. Shown only when there is something to choose between, or a choice
 * already made to undo.
 */
export function GenreFilter({ genres, chosen, hrefFor }: Props) {
  const current = genreNamed(genres, chosen);
  if (genres.length < 2 && !chosen) return null;
  return (
    <GenreMenu
      choices={genres.map((name) => ({ name, href: hrefFor(genreSlug(name)) }))}
      chosen={current}
      anyHref={hrefFor(undefined)}
    />
  );
}
