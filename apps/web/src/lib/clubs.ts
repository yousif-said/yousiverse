import type { RouterOutputs } from "@yousiverse/api";
import type { IconName } from "@/components/ui/icon";
import { MEDIA, type MediaType } from "./media";

export type Club = RouterOutputs["clubs"]["get"];
export type ClubAccess = Club["access"];

type AccessInfo = {
  label: string;
  hint: string;
  icon: IconName;
};

export const ACCESS: Record<ClubAccess, AccessInfo> = {
  public: { label: "Public", hint: "Any user can find it and join", icon: "globe" },
  invite_only: {
    label: "Private",
    hint: "Only members and people they invite can see it",
    icon: "lock",
  },
};

export const CLUB_ACCESS_LEVELS = Object.keys(ACCESS) as ClubAccess[];

export function coveredTypes(types: MediaType[]): string {
  const names = types.map((type, index) =>
    index === 0 || type === "tv" ? MEDIA[type].label : MEDIA[type].plural,
  );
  return new Intl.ListFormat("en-US", { type: "conjunction" }).format(names);
}

export function clubPath(id: string, invite?: string | null): string {
  return invite ? `/clubs/${id}?invite=${encodeURIComponent(invite)}` : `/clubs/${id}`;
}

export function discussionPath(clubId: string, threadId: string): string {
  return `/clubs/${clubId}/discussions/${threadId}`;
}
