import type { CSSProperties } from "react";
import type { MediaType } from "./media";

export type TitleArt = {
  type: MediaType;
  providerId: string;
  title: string;
  releaseYear?: number | null;
  posterUrl: string | null;
  backdropUrl?: string | null;
  artHue?: number | null;
  artSaturation?: number | null;
  posterAspect?: number | null;
};

export function titleKey(title: Pick<TitleArt, "type" | "providerId">): string {
  return `${title.type}:${title.providerId}`;
}

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

const BOOK_RATIO = 0.66;

export function ratioOf(title: Pick<TitleArt, "type" | "posterAspect">): number {
  switch (title.type) {
    case "movie":
      return 0.667;
    case "tv":
      return 1.778;
    case "game":
      return 0.75;
    case "book":
      return title.posterAspect ? clamp(title.posterAspect / 1000, 0.56, 0.8) : BOOK_RATIO;
  }
}

export type Tone = Pick<TitleArt, "artHue" | "artSaturation">;

export function toneStyle(title: Tone | null | undefined): CSSProperties {
  if (!title || title.artHue == null) return {};
  return {
    "--tone-h": title.artHue,
    "--tone-s": clamp(title.artSaturation ?? 0, 22, 78),
  } as CSSProperties;
}

export function tonedClass(title: Tone | null | undefined): string | undefined {
  return title && title.artHue != null ? "toned" : undefined;
}

export function glowStyle(title: Tone): CSSProperties {
  return {
    "--h": title.artHue ?? 40,
    "--s": title.artHue == null ? 0 : clamp(title.artSaturation ?? 0, 20, 80),
  } as CSSProperties;
}

export function ambientOf(title: Pick<TitleArt, "posterUrl" | "backdropUrl">): string | null {
  return title.backdropUrl ?? title.posterUrl;
}

export function morphName(title: Pick<TitleArt, "type" | "providerId">): string | undefined {
  if (title.type === "tv") return undefined;
  return `art-${title.type}-${title.providerId.replace(/[^a-zA-Z0-9]/g, "-")}`;
}
