import { useColorScheme } from "react-native";

/**
 * The web app's tokens (`packages/ui/src/styles/globals.css`), for a phone: ink and ivory for
 * the interface, one color per medium, night first and day designed beside it.
 */
const night = {
  bg: "#0b0b0d",
  bgRaised: "#141417",
  surface: "rgba(255, 255, 255, 0.045)",
  surface2: "rgba(255, 255, 255, 0.08)",
  line: "rgba(255, 255, 255, 0.09)",
  lineStrong: "rgba(255, 255, 255, 0.18)",
  fg: "#f4f1ea",
  fg2: "rgba(244, 241, 234, 0.72)",
  fg3: "rgba(244, 241, 234, 0.52)",
  movie: "#ff7566",
  tv: "#62adff",
  game: "#b796ff",
  book: "#f2c14e",
  good: "#6fd39a",
  warn: "#ff8a7a",
};

const day: typeof night = {
  bg: "#f3f2ee",
  bgRaised: "#ffffff",
  surface: "rgba(19, 19, 22, 0.04)",
  surface2: "rgba(19, 19, 22, 0.075)",
  line: "rgba(19, 19, 22, 0.1)",
  lineStrong: "rgba(19, 19, 22, 0.22)",
  fg: "#131316",
  fg2: "rgba(19, 19, 22, 0.74)",
  fg3: "rgba(19, 19, 22, 0.62)",
  movie: "#c8402f",
  tv: "#1f6fd1",
  game: "#6d43d9",
  book: "#94660a",
  good: "#1f7a4a",
  warn: "#b83a2a",
};

export type Theme = typeof night;

/** Colors that stay the same in night and day: type on artwork, and what artwork fades into. */
export const INK_LIGHT = "#ffffff";
export const INK_DARK = "#0b0b0d";

export function useTheme(): Theme {
  return useColorScheme() === "light" ? day : night;
}

/** Serif for stories, sans for the interface, mono for measurements. */
export const FONT = {
  display: "Fraunces_500Medium",
  sans: "HankenGrotesk_400Regular",
  sansMedium: "HankenGrotesk_500Medium",
  sansBold: "HankenGrotesk_700Bold",
  mono: "GeistMono_400Regular",
} as const;

export const RADIUS = { sm: 8, md: 12, lg: 16, xl: 22 } as const;
export const GUTTER = 20;
