export const DRAWINGS = [
  "detective",
  "astronaut",
  "wizard",
  "knight",
  "robot",
  "pirate",
  "cowboy",
  "samurai",
  "vampire",
  "ghost",
  "alien",
  "vigilante",
  "explorer",
  "spy",
  "scientist",
  "dragon",
  "android",
  "witch",
  "pilot",
  "ninja",
  "mermaid",
  "zombie",
  "monarch",
  "raider",
  "elf",
  "werewolf",
  "mummy",
  "diver",
  "player",
  "bookworm",
] as const;
export type Drawing = (typeof DRAWINGS)[number];

export const CLUB_SCENES = [
  "cinema-night",
  "couch-watch",
  "arcade-squad",
  "book-nook",
  "campfire-tales",
  "starship-crew",
  "all-worlds",
  "cafe-table",
] as const;
export type ClubScene = (typeof CLUB_SCENES)[number];

export const CLUB_DRAWINGS = [...CLUB_SCENES, ...DRAWINGS] as const;
export type ClubDrawing = (typeof CLUB_DRAWINGS)[number];

export const DRAWN_PREFIX = "drawn:";
