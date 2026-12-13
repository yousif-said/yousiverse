import { VISIBILITY_LABELS } from "@yousiverse/api/words";
import type { IconName } from "@/components/ui/icon";
import type { LibraryEntry } from "./library";

export type Visibility = LibraryEntry["visibility"];

export const VISIBILITY: Record<Visibility, { label: string; icon: IconName }> = {
  public: { label: VISIBILITY_LABELS.public, icon: "globe" },
  friends: { label: VISIBILITY_LABELS.friends, icon: "clubs" },
  private: { label: VISIBILITY_LABELS.private, icon: "lock" },
};

export const VISIBILITIES = Object.keys(VISIBILITY) as Visibility[];

export const VISIBILITY_CHOICES = VISIBILITIES.map((visibility) => ({
  value: visibility,
  ...VISIBILITY[visibility],
}));

export function isVisibility(value: unknown): value is Visibility {
  return VISIBILITIES.includes(value as Visibility);
}

export function visibilityNote(visibility: Visibility, onlyYou = "only you"): string {
  if (visibility === "public") return "";
  return visibility === "friends" ? ", friends only" : `, ${onlyYou}`;
}
