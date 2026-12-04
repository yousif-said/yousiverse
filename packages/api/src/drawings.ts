/**
 * The app's own drawn pictures a person can choose instead of their initials, by name. Each is
 * drawn in `apps/web/src/components/people/drawn-avatars.tsx`. Add new ones at the end: a name
 * that is in use must never be removed, because profiles store it.
 */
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

/**
 * How a chosen drawing is written where a picture is given as one piece of text (`shownPicture`):
 * `drawn:<name>`. Any other picture is the address of an image.
 */
export const DRAWN_PREFIX = "drawn:";
