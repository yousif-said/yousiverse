import Link from "next/link";
import { Avatar } from "@/components/ui/avatar";
import { Icon } from "@/components/ui/icon";
import { profilePath } from "@/lib/profile";

/** How a person stands with the viewer, when it is worth saying. */
export type Relation = "friends" | "follows_you";

const RELATION_WORDS: Record<Relation, string> = { friends: "Friends", follows_you: "Follows you" };

/** "Friends" or "Follows you" as a mark of its own, beside a profile's name. */
export function RelationChip({ relation }: { relation: Relation }) {
  return relation === "friends" ? (
    <span className="chip chip--good">
      <Icon name="check" size="sm" />
      Friends
    </span>
  ) : (
    <span className="chip">Follows you</span>
  );
}

/** Friends when each follows the other, "Follows you" when only they follow. */
export function relationOf(following: boolean, followsYou: boolean): Relation | undefined {
  if (!followsYou) return undefined;
  return following ? "friends" : "follows_you";
}

type Props = {
  person: { username: string; name: string; picture?: string | null };
  /** What to say under the name instead of the username: "Admin". */
  note?: string;
  relation?: Relation;
  /** What sits at the far end: a follow button, or a mark that this is the viewer. */
  children?: React.ReactNode;
};

/** A person as one line in a list: their mark and their name, leading to their profile. */
export function PersonRow({ person, note, relation, children }: Props) {
  const href = profilePath(person.username);
  return (
    <li className="person">
      {/* The name beside it is the link to tab to; the mark is only a bigger thing to click. */}
      <Link href={href} aria-hidden="true" tabIndex={-1}>
        <Avatar username={person.username} name={person.name} picture={person.picture} size={40} />
      </Link>
      <Link href={href}>
        <b>{person.name}</b>
        <span>
          {note ?? `@${person.username}`}
          {relation && ` · ${RELATION_WORDS[relation]}`}
        </span>
      </Link>
      {children}
    </li>
  );
}
