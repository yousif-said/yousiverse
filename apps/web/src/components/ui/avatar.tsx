import type { CSSProperties } from "react";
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
};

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
 * A person's mark: the initials of their name on a gradient made from their username. Decorative, because
 * a name is always written next to it.
 */
export function Avatar({ username, name, size, title }: Props) {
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
  return (
    <span
      className="av"
      aria-hidden="true"
      title={title ?? `@${username}`}
      style={{ ...sized, "--h": hueOf(username) } as CSSProperties}
    >
      {initialsOf(name || username)}
    </span>
  );
}
