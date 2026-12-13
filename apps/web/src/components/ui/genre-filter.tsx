import { genreSlug } from "@yousiverse/api/words";
import { GenreMenu } from "./genre-menu";

type Props = {
  genres: string[];

  chosen: string | undefined;

  hrefFor: (genre: string | undefined) => string;
};

export function genresIn(titles: { genres: string[] }[]): string[] {
  return [...new Set(titles.flatMap((title) => title.genres))].sort((a, b) => a.localeCompare(b));
}

export function genreNamed(genres: string[], slug: string | undefined): string | undefined {
  return genres.find((genre) => genreSlug(genre) === slug);
}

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
