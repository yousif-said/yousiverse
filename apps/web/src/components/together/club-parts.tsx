import { Icon } from "@/components/ui/icon";
import { ACCESS, type ClubAccess } from "@/lib/clubs";
import { pluralize } from "@/lib/format";

export function AccessChip({ access }: { access: ClubAccess }) {
  return (
    <span className="chip">
      <Icon name={ACCESS[access].icon} size="sm" />
      {ACCESS[access].label}
    </span>
  );
}

export function PostCount({ replies }: { replies: number }) {
  const posts = replies + 1;
  return (
    <span className="thread__n">
      <Icon name="msg" size="sm" />
      <span aria-hidden="true">{posts}</span>
      <span className="sr-only">{pluralize(posts, "post")}</span>
    </span>
  );
}
