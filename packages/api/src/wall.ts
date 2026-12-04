import type { MediaType } from "@yousiverse/db/schema";

type WallTitle = { type: MediaType; providerId: string };

const round = (movie: string, tv: string, game: string, book: string): WallTitle[] => [
  { type: "movie", providerId: movie },
  { type: "tv", providerId: tv },
  { type: "game", providerId: game },
  { type: "book", providerId: book },
];

/**
 * The titles on the front door's wall, in the order they are dealt: one of each medium a round.
 * All of them come from the starter catalog (`scripts/starter-data.ts`), so the wall is the same
 * for everybody and never follows what people open.
 */
export const WALL_TITLES: WallTitle[] = [
  // The Dark Knight, Breaking Bad, Breath of the Wild, Dune
  ...round("155", "1396", "7346", "OL893414W"),
  // Spirited Away, Game of Thrones, Elden Ring, The Hobbit
  ...round("129", "1399", "119133", "OL27482W"),
  // The Matrix, Stranger Things, Hades, Harry Potter and the Philosopher's Stone
  ...round("603", "66732", "113112", "OL82563W"),
  // Parasite, Severance, The Witcher 3, A Game of Thrones
  ...round("496243", "95396", "1942", "OL257943W"),
  // Star Wars, Arcane, Red Dead Redemption 2, The Hunger Games
  ...round("11", "94605", "25076", "OL5735363W"),
  // The Fellowship of the Ring, The Last of Us, Super Mario Odyssey, 1984
  ...round("120", "100088", "26758", "OL1168083W"),
  // Into the Spider-Verse, The Office, Minecraft, Project Hail Mary
  ...round("324857", "2316", "121", "OL21745884W"),
  // Mad Max: Fury Road, Avatar: The Last Airbender, The Last of Us Part II, The Great Gatsby
  ...round("76341", "246", "26192", "OL468431W"),
  // Dune: Part Two, Succession, Hollow Knight, Piranesi
  ...round("693134", "76331", "14593", "OL20893680W"),
];
