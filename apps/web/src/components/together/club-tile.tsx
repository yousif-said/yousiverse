import type { RouterOutputs } from "@yousiverse/api";
import Link from "next/link";
import type { CSSProperties } from "react";
import { Thumb } from "@/components/media/artwork";
import { Medium } from "@/components/media/medium";
import { Avatar } from "@/components/ui/avatar";
import { clubPath } from "@/lib/clubs";
import { pluralize } from "@/lib/format";
import { toneStyle } from "@/lib/titles";
import { ClubBanner } from "./club-banner";
import { AccessChip } from "./club-parts";

type Props = {
  club: RouterOutputs["clubs"]["discover"][number];
  joined: boolean;
};

const PLAIN = { "--tone-s": 0 } as CSSProperties;

export function ClubTile({ club, joined }: Props) {
  const lead = club.picks[0];
  const latest = club.latestDiscussion;
  // A club that is on one title now shows that title alone; otherwise its latest picks.
  const shown = club.currentPickTitle ? [club.currentPickTitle] : club.picks.slice(0, 4);
  return (
    <Link
      className="tile tile--club toned"
      href={clubPath(club.id)}
      style={lead?.artHue == null ? PLAIN : toneStyle(lead)}
    >
      <div className="tile__body">
        <div
          className={
            club.picks.length > 0 ? "club-tile__hero club-tile__hero--picks" : "club-tile__hero"
          }
        >
          <ClubBanner types={club.mediaTypes} picture={club.picture} className="tile__banner" />
          <div className="club-tile__scrim" aria-hidden="true" />
        </div>
        {club.picks.length > 0 && (
          <div className="club-tile__picks">
            {shown.map((pick) => (
              <Thumb key={pick.mediaId} title={pick} link={false} />
            ))}
          </div>
        )}
        <div>
          <h3 className="d3">{club.name}</h3>
          {club.description && <p className="tile__about dim line-clamp-3">{club.description}</p>}
        </div>
        <div className="tile__meta">
          <span className="inline-flex gap-2">
            {club.mediaTypes.map((type) => (
              <Medium key={type} type={type} label={false} />
            ))}
          </span>
          <AccessChip access={club.access} />
          <span className="avs">
            {club.members.map(({ username, name, picture }) => (
              <Avatar key={username} username={username} name={name} picture={picture} size={22} />
            ))}
          </span>
          <span>{pluralize(club.memberCount, "member")}</span>
        </div>
        <div className="tile__foot">
          {club.currentPick ? (
            <span className="min-w-0 truncate">
              Now on <cite>{club.currentPick}</cite>
            </span>
          ) : joined ? (
            latest ? (
              <>
                <span className="min-w-0 truncate">{latest.title}</span>
                <span className="whitespace-nowrap">
                  {pluralize(club.discussionCount, "discussion")}
                </span>
              </>
            ) : (
              <span>No discussions yet</span>
            )
          ) : (
            <span className="min-w-0 truncate">Admin: {club.owner ?? "a Yousiverse member"}</span>
          )}
        </div>
      </div>
    </Link>
  );
}
