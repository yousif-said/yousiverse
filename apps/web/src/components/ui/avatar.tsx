import { DRAWINGS, DRAWN_PREFIX, type Drawing } from "@yousiverse/api/drawings";
import type { CSSProperties } from "react";
import { DrawnAvatar, drawingHue } from "@/components/people/drawn-avatars";
import { hueOf } from "@/lib/hue";

type Props = {
  /** Null for a person who has not chosen a username. */
  username: string | null | undefined;
  /** Their name, when it is at hand: the mark then shows its first and last initials. */
  name?: string | null;
  /** Diameter in pixels. The design's default is 32. */
  size?: number;
  /** The tooltip, when it should say more than the username. */
  title?: string;
  /**
   * The picture they chose, as the API gives it (`shownPicture`): `drawn:<name>` for one of the
   * app's drawings, otherwise an image's address. Null or left out, their initials are drawn.
   */
  picture?: string | null;
};

function drawingOf(picture: string): Drawing | null {
  const name = picture.slice(DRAWN_PREFIX.length);
  return picture.startsWith(DRAWN_PREFIX) && (DRAWINGS as readonly string[]).includes(name)
    ? (name as Drawing)
    : null;
}

/** The first letter of the first and of the last word: "Ada Lovelace" is AL, "Ada" is A. */
export function initialsOf(name: string): string {
  const words = name
    .trim()
    .split(/[\s_]+/)
    .filter(Boolean);
  const first = words[0]?.[0] ?? "";
  const last = words.length > 1 ? (words.at(-1)?.[0] ?? "") : "";
  return `${first}${last}`.toUpperCase();
}

/**
 * A person's mark: the picture they chose, or else the initials of their name on a gradient made
 * from their username. Decorative, because a name is always written next to it.
 */
export function Avatar({ username, name, size, title, picture }: Props) {
  const sized: Record<string, string> = size ? { "--sz": `${size}px` } : {};
  if (!username) {
    return (
      <span
        className="av"
        aria-hidden="true"
        style={{ ...sized, "--h": 40, filter: "grayscale(1)" } as CSSProperties}
      >
        ?
      </span>
    );
  }
  const tooltip = title ?? `@${username}`;
  const drawing = picture ? drawingOf(picture) : null;
  if (drawing) {
    return (
      <span
        className="av av--art"
        aria-hidden="true"
        title={tooltip}
        style={{ ...sized, "--h": drawingHue(drawing) } as CSSProperties}
      >
        <DrawnAvatar drawing={drawing} />
      </span>
    );
  }
  if (picture && !picture.startsWith(DRAWN_PREFIX)) {
    return (
      <span className="av av--art" aria-hidden="true" title={tooltip} style={sized}>
        {/* biome-ignore lint/performance/noImgElement: a poster from the provider's CDN or a 512-pixel upload, both already small; Next's optimizer would only add cost. */}
        <img src={picture} alt="" loading="lazy" decoding="async" />
      </span>
    );
  }
  return (
    <span
      className="av"
      aria-hidden="true"
      title={tooltip}
      style={{ ...sized, "--h": hueOf(username) } as CSSProperties}
    >
      {initialsOf(name || username)}
    </span>
  );
}
