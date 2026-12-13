import type { MediaType } from "@yousiverse/db/schema";

type WallTitle = { type: MediaType; providerId: string };

const round = (movie: string, tv: string, game: string, book: string): WallTitle[] => [
  { type: "movie", providerId: movie },
  { type: "tv", providerId: tv },
  { type: "game", providerId: game },
  { type: "book", providerId: book },
];

export const WALL_TITLES: WallTitle[] = [
  ...round("155", "1396", "7346", "OL893414W"),

  ...round("129", "1399", "119133", "OL27482W"),

  ...round("603", "66732", "113112", "OL82563W"),

  ...round("496243", "95396", "1942", "OL257943W"),

  ...round("11", "94605", "25076", "OL5735363W"),

  ...round("120", "100088", "26758", "OL1168083W"),

  ...round("324857", "2316", "121", "OL21745884W"),

  ...round("76341", "246", "26192", "OL468431W"),

  ...round("693134", "76331", "14593", "OL20893680W"),
];
