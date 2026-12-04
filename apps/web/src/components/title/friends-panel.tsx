import type { RouterOutputs } from "@yousiverse/api";
import Link from "next/link";
import { TheirScore } from "@/components/people/their-score";
import { Avatar } from "@/components/ui/avatar";
import { profilePath } from "@/lib/profile";

export type FollowedRating = RouterOutputs["ratings"]["fromFollowing"][number];

/** What each person the viewer follows rated this title, highest first. Nothing when none did. */
export function FriendsPanel({ ratings }: { ratings: FollowedRating[] }) {
  if (ratings.length === 0) return null;
  return (
    <div className="panel">
      <div className="panel__head">
        <h3 className="panel__title">People you follow</h3>
        <span className="mono hint">{ratings.length}</span>
      </div>
      <ul className="rows" style={{ margin: "0 -8px" }}>
        {ratings.map(({ username, name, picture, value }) => (
          <li key={username}>
            <Link
              className="row"
              href={profilePath(username)}
              style={{ gridTemplateColumns: "auto minmax(0, 1fr) auto", padding: "7px 8px" }}
            >
              <Avatar username={username} name={name} picture={picture} />
              <span className="row__title">{name ?? username}</span>
              <TheirScore value={value} username={username} />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
