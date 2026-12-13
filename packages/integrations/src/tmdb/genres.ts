/**
 * TMDB names a title's genres in full on its own page, but in every list (search, similar,
 * trending, discover) gives only their numbers. These are the numbers, which TMDB does not
 * change; movies and shows have their own lists.
 */
const GENRES = {
  movie: {
    28: "Action",
    12: "Adventure",
    16: "Animation",
    35: "Comedy",
    80: "Crime",
    99: "Documentary",
    18: "Drama",
    10751: "Family",
    14: "Fantasy",
    36: "History",
    27: "Horror",
    10402: "Music",
    9648: "Mystery",
    10749: "Romance",
    878: "Science Fiction",
    10770: "TV Movie",
    53: "Thriller",
    10752: "War",
    37: "Western",
  },
  tv: {
    10759: "Action & Adventure",
    16: "Animation",
    35: "Comedy",
    80: "Crime",
    99: "Documentary",
    18: "Drama",
    10751: "Family",
    10762: "Kids",
    9648: "Mystery",
    10763: "News",
    10764: "Reality",
    10765: "Sci-Fi & Fantasy",
    10766: "Soap",
    10767: "Talk",
    10768: "War & Politics",
    37: "Western",
  },
} as const satisfies Record<"movie" | "tv", Record<number, string>>;

/** The names of the genres a list gave by number. A number TMDB has since added is left out. */
export function genreNames(type: "movie" | "tv", ids: number[]): string[] {
  const names: Record<number, string> = GENRES[type];
  return ids.flatMap((id) => names[id] ?? []);
}

/** The number TMDB knows a genre by, for asking it for that genre. */
export function genreId(type: "movie" | "tv", name: string): number | undefined {
  const found = Object.entries(GENRES[type]).find(([, genre]) => genre === name);
  return found ? Number(found[0]) : undefined;
}
