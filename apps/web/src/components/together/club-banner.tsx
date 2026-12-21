import { DRAWN_PREFIX, type Drawing } from "@yousiverse/api/drawings";
import { cn } from "cn";
import type { CSSProperties, ReactNode } from "react";
import { DrawnAvatar, drawingHue } from "@/components/people/drawn-avatars";
import type { MediaType } from "@/lib/media";
import { ClubSceneArt, isClubScene } from "./club-scenes";

type Props = {
  types: MediaType[];
  picture?: string | null;
  className?: string;
};

const OBJECTS: Record<MediaType, ReactNode> = {
  movie: (
    <>
      <path className="dark" d="M60 82 L98 90 L96 99 L58 91 Z" />
      <circle cx="50" cy="50" r="40" />
      <path className="lit" d="M17 38 A36 36 0 0 1 44 14 A40 40 0 0 0 17 38 Z" />
      <circle className="dark" cx="50" cy="28" r="9" />
      <circle className="dark" cx="70.9" cy="43.2" r="9" />
      <circle className="dark" cx="62.9" cy="67.8" r="9" />
      <circle className="dark" cx="37.1" cy="67.8" r="9" />
      <circle className="dark" cx="29.1" cy="43.2" r="9" />
      <circle className="lit" cx="50" cy="50" r="5" />
    </>
  ),
  tv: (
    <>
      <path className="dark" d="M50 26 L30 4 M50 26 L72 6" strokeWidth="3" />
      <rect x="6" y="24" width="88" height="62" rx="13" />
      <rect className="dark" x="14" y="32" width="58" height="46" rx="9" />
      <path className="lit faint" d="M18 42 H68 M18 50 H68 M18 58 H68 M18 66 H68" strokeWidth="2" />
      <circle className="lit" cx="83" cy="44" r="4.5" />
      <circle className="dark" cx="83" cy="60" r="4.5" />
      <rect className="dark" x="20" y="86" width="10" height="6" rx="2" />
      <rect className="dark" x="70" y="86" width="10" height="6" rx="2" />
    </>
  ),
  game: (
    <>
      <path d="M22 30 C26 26 34 27 38 28 H62 C66 27 74 26 78 30 C86 38 94 62 92 74 C90 84 80 84 74 76 L66 64 H34 L26 76 C20 84 10 84 8 74 C6 62 14 38 22 30 Z" />
      <path
        className="lit faint"
        d="M22 30 C26 26 34 27 38 28 H62 C60 32 40 33 30 36 C24 38 18 46 14 52 C16 44 18 35 22 30 Z"
      />
      <rect className="dark" x="20" y="42" width="20" height="7" rx="1.5" />
      <rect className="dark" x="26.5" y="35.5" width="7" height="20" rx="1.5" />
      <circle className="lit" cx="70" cy="37" r="4" />
      <circle className="dark" cx="78" cy="45" r="4" />
      <circle className="dark" cx="62" cy="45" r="4" />
      <circle className="lit" cx="70" cy="53" r="4" />
    </>
  ),
  book: (
    <>
      <path
        className="dark"
        d="M50 40 C38 32 20 31 6 35 V84 C20 80 38 81 50 88 C62 81 80 80 94 84 V35 C80 31 62 32 50 40 Z"
      />
      <path d="M50 34 C40 27 24 26 11 29 V76 C24 73 40 74 50 81 Z" />
      <path className="lit" d="M50 34 C60 27 76 26 89 29 V76 C76 73 60 74 50 81 Z" />
      <path
        className="dark faint"
        d="M18 40 C28 38 38 39 44 42 M18 49 C28 47 38 48 44 51 M18 58 C28 56 38 57 44 60 M56 42 C62 39 72 38 82 40 M56 51 C62 48 72 47 82 49 M56 60 C62 57 72 56 82 58"
        strokeWidth="2"
      />
    </>
  ),
};

export function ClubBanner({ types, picture, className }: Props) {
  if (picture?.startsWith(DRAWN_PREFIX)) {
    const key = picture.slice(DRAWN_PREFIX.length);
    if (isClubScene(key)) {
      return (
        <div className={cn("banner banner--scene", className)} aria-hidden="true">
          <ClubSceneArt scene={key} />
        </div>
      );
    }
    const drawing = key as Drawing;
    return (
      <div
        className={cn("banner banner--avatar", className)}
        style={{ "--av-hue": drawingHue(drawing) } as CSSProperties}
        aria-hidden="true"
      >
        <span className="inline-block size-18 overflow-hidden rounded-full ring-2 ring-white/15">
          <DrawnAvatar drawing={drawing} />
        </span>
      </div>
    );
  }
  if (picture) {
    return (
      <div className={cn("banner banner--picture", className)} aria-hidden="true">
        {/* biome-ignore lint/performance/noImgElement: club pictures are hosted externally on Vercel Blob. */}
        <img className="club-banner-img" src={picture} alt="" />
      </div>
    );
  }
  return (
    <div className={cn("banner", className)} data-worlds={types.length} aria-hidden="true">
      {types.map((type) => (
        <span key={type} className={`banner__world banner__world--${type}`}>
          <svg viewBox="0 0 100 100" aria-hidden="true">
            {OBJECTS[type]}
          </svg>
        </span>
      ))}
    </div>
  );
}
