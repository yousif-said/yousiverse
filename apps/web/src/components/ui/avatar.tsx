import { DRAWINGS, DRAWN_PREFIX, type Drawing } from "@yousiverse/api/drawings";
import Link from "next/link";
import type { CSSProperties } from "react";
import { DrawnAvatar, drawingHue } from "@/components/people/drawn-avatars";
import { hueOf } from "@/lib/hue";
import { profilePath } from "@/lib/profile";

/** In a line of small print, a dense row, a row, a card, and a page of its own. */
type AvatarSize = 20 | 28 | 40 | 64 | 96;

type Props = {
  username: string | null | undefined;
  name?: string | null;
  size?: AvatarSize;
  title?: string;
  picture?: string | null;
  linked?: boolean;
};

function drawingOf(picture: string): Drawing | null {
  const name = picture.slice(DRAWN_PREFIX.length);
  return picture.startsWith(DRAWN_PREFIX) && (DRAWINGS as readonly string[]).includes(name)
    ? (name as Drawing)
    : null;
}

export function initialsOf(name: string): string {
  const words = name
    .trim()
    .split(/[\s_]+/)
    .filter(Boolean);
  const first = words[0]?.[0] ?? "";
  const last = words.length > 1 ? (words.at(-1)?.[0] ?? "") : "";
  return `${first}${last}`.toUpperCase();
}

export function Avatar({ username, name, size, title, picture, linked }: Props) {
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
  let badge: React.ReactNode;
  if (drawing) {
    badge = (
      <span
        className="av av--art"
        aria-hidden="true"
        title={tooltip}
        style={{ ...sized, "--h": drawingHue(drawing) } as CSSProperties}
      >
        <DrawnAvatar drawing={drawing} />
      </span>
    );
  } else if (picture && !picture.startsWith(DRAWN_PREFIX)) {
    badge = (
      <span className="av av--art" aria-hidden="true" title={tooltip} style={sized}>
        {/* biome-ignore lint/performance/noImgElement: a poster from the provider's CDN or a 512-pixel upload, both already small; Next's optimizer would only add cost. */}
        <img src={picture} alt="" loading="lazy" decoding="async" />
      </span>
    );
  } else {
    badge = (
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
  if (!linked) return badge;
  return (
    <Link className="av-link" href={profilePath(username)} aria-label={name || `@${username}`}>
      {badge}
    </Link>
  );
}
