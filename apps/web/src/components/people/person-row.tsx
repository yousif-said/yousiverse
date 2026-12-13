import Link from "next/link";
import { Avatar } from "@/components/ui/avatar";
import { Icon } from "@/components/ui/icon";
import { profilePath } from "@/lib/profile";

export type Relation = "friends" | "follows_you";

const RELATION_WORDS: Record<Relation, string> = { friends: "Friends", follows_you: "Follows you" };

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

export function relationOf(following: boolean, followsYou: boolean): Relation | undefined {
  if (!followsYou) return undefined;
  return following ? "friends" : "follows_you";
}

type Props = {
  person: { username: string; name: string; picture?: string | null };

  note?: string;
  relation?: Relation;

  children?: React.ReactNode;
};

export function PersonRow({ person, note, relation, children }: Props) {
  const href = profilePath(person.username);
  return (
    <li className="person">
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
