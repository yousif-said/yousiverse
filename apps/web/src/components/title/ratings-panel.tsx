import type { RouterOutputs } from "@yousiverse/api";
import Link from "next/link";
import { Meter } from "@/components/media/score";
import { TheirScore } from "@/components/people/their-score";
import { Avatar } from "@/components/ui/avatar";
import { pluralize } from "@/lib/format";
import { profilePath } from "@/lib/profile";

export type FollowedRating = RouterOutputs["ratings"]["fromFollowing"][number];

type Props = {
  average: number | null;
  count: number;
  followed: FollowedRating[];
};

const outOfTen = (quarterPoints: number) => (quarterPoints / 4).toFixed(1);

export function RatingsPanel({ average, count, followed }: Props) {
  if (average === null && followed.length === 0) return null;
  const followingAverage =
    followed.length > 0
      ? followed.reduce((sum, item) => sum + item.value, 0) / followed.length
      : null;

  return (
    <div className="panel ratings-panel">
      <div className="panel__head">
        <h3 className="panel__title">Ratings</h3>
      </div>
      <div className="ratings-summary">
        <div className="ratings-stat">
          <span className="label">Community</span>
          {average !== null ? (
            <>
              <div className="ratings-stat__val">
                <Meter value={(average / 40) * 100} />
                <b>{outOfTen(average)}</b>
              </div>
              <span className="hint">{pluralize(count, "rating")}</span>
            </>
          ) : (
            <span className="hint">No ratings yet</span>
          )}
        </div>
        {followingAverage !== null && (
          <div className="ratings-stat">
            <span className="label">Following</span>
            <div className="ratings-stat__val">
              <Meter value={(followingAverage / 40) * 100} />
              <b>{outOfTen(followingAverage)}</b>
            </div>
            <span className="hint">{pluralize(followed.length, "rating")}</span>
          </div>
        )}
      </div>
      {followed.length > 0 && (
        <ul className="rows ratings-people">
          {followed.map(({ username, name, picture, value }) => (
            <li key={username}>
              <Link
                className="row"
                href={profilePath(username)}
                style={{ gridTemplateColumns: "auto minmax(0, 1fr) auto", padding: "7px 8px" }}
              >
                <Avatar username={username} name={name} picture={picture} size={28} />
                <span className="row__title">{name ?? username}</span>
                <TheirScore value={value} username={username} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
