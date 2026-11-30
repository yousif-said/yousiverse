import { cn } from "cn";
import type { MediaType } from "@/lib/media";

type Props = {
  /** What the club covers, in the app's order of media. Each becomes one world in its sky. */
  types: MediaType[];
  className?: string;
};

/**
 * A club's banner: a patch of sky with one world for each medium the club covers, drawn in that
 * medium's color. Decoration only; what the club covers is always said in words beside it.
 */
export function ClubBanner({ types, className }: Props) {
  return (
    <div className={cn("banner", className)} data-worlds={types.length} aria-hidden="true">
      {types.map((type) => (
        <span key={type} className={`banner__world banner__world--${type}`} />
      ))}
    </div>
  );
}
