import Link from "next/link";
import { FollowButton } from "@/components/follow-button";
import { Avatar } from "@/components/ui/avatar";
import { profilePath } from "@/lib/profile";

type Props = {
  person: { username: string; name: string | null; picture?: string | null };
  note?: string;
  following: boolean;
  followsYou: boolean;
  isMe?: boolean;
};

export function UserCard({ person, note, following, followsYou, isMe = false }: Props) {
  const name = person.name ?? person.username;
  return (
    <li className="people-card">
      <Avatar
        username={person.username}
        name={person.name}
        picture={person.picture}
        size={64}
        linked
      />
      <div className="min-w-0 flex-1">
        <Link href={profilePath(person.username)} className="row__title block truncate">
          {name}
        </Link>
        <div className="row__sub truncate">@{person.username}</div>
        {note && <div className="hint mt-1">{note}</div>}
      </div>
      {isMe ? (
        <span className="chip">You</span>
      ) : (
        <FollowButton
          username={person.username}
          name={name}
          initiallyFollowing={following}
          followsYou={followsYou}
        />
      )}
    </li>
  );
}
