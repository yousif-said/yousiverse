import type { RouterOutputs } from "@yousiverse/api";
import Link from "next/link";
import { Thumb } from "@/components/media/artwork";
import { ClubBanner } from "@/components/together/club-banner";
import { Icon } from "@/components/ui/icon";
import { SectionHead } from "@/components/ui/section-head";
import { discussionPath } from "@/lib/clubs";
import { agoLabel, dayOf, midSentence } from "@/lib/days";
import { pluralize } from "@/lib/format";
import { reviewPath } from "@/lib/media";
import { NewChip } from "./new-chip";

type Liked = RouterOutputs["reactions"]["news"][number];

const line = (liked: Liked) =>
  `${pluralize(liked.likes, "like")} · ${midSentence(agoLabel(dayOf(new Date(liked.latestAt))))}`;

const GROUPS: { kinds: Liked["kind"][]; heading: string }[] = [
  { kinds: ["review"], heading: "Reviews" },
  { kinds: ["reply"], heading: "Replies" },
  { kinds: ["discussion", "post"], heading: "Discussions" },
];

function Row({ liked }: { liked: Liked }) {
  if (liked.kind === "review" || liked.kind === "reply") {
    return (
      <li className="invite invite--link">
        <Thumb title={liked} decorative />
        <div className="min-w-0">
          <Link
            className="row__title block"
            href={reviewPath(liked, liked.reviewId, liked.kind === "reply")}
          >
            {liked.title}
          </Link>
          <div className="row__sub">{line(liked)}</div>
          {"words" in liked && <p className="act__quote">“{liked.words}”</p>}
        </div>
        <div className="row__end">
          <NewChip isNew={liked.newLikes > 0} count={liked.newLikes} />
        </div>
      </li>
    );
  }
  return (
    <li>
      <Link className="thread" href={discussionPath(liked.clubId, liked.threadId)}>
        <ClubBanner types={liked.clubMediaTypes} picture={liked.clubPicture} />
        <div>
          <div className="thread__t">{liked.threadTitle}</div>
          <div className="thread__s">
            <span className="thread__club">
              <Icon name="clubs" size="sm" />
              <span className="sr-only">In the club </span>
              {liked.clubName}
            </span>
            {line(liked)}
          </div>
          {"words" in liked && <p className="act__quote">“{liked.words}”</p>}
        </div>
        <NewChip isNew={liked.newLikes > 0} count={liked.newLikes} />
      </Link>
    </li>
  );
}

/** What a person wrote that was liked lately, by what it was: how many likes, never whose. */
export function LikeNews({ likes }: { likes: Liked[] }) {
  const shown = GROUPS.flatMap(({ kinds, heading }) => {
    const rows = likes.filter((liked) => kinds.includes(liked.kind));
    return rows.length > 0 ? { heading, rows } : [];
  });
  return shown.map(({ heading, rows }, index) => (
    <section
      key={heading}
      className={index > 0 ? "section" : undefined}
      aria-label={`Liked ${heading.toLowerCase()}`}
    >
      <SectionHead title={heading} />
      <ul>
        {rows.map((liked) => (
          <Row key={`${liked.kind}:${liked.id}`} liked={liked} />
        ))}
      </ul>
    </section>
  ));
}
