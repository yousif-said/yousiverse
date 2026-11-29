import Link from "next/link";
import { FollowButton } from "@/components/follow-button";
import { Thumb } from "@/components/media/artwork";
import { Medium } from "@/components/media/medium";
import { TitleCard, Wall } from "@/components/media/title-card";
import { ListTile } from "@/components/together/list-tile";
import { LinkSegmented } from "@/components/ui/link-tabs";
import { agoLabel, dayOf } from "@/lib/days";
import { formatRating } from "@/lib/format";
import { LIBRARY_STATUSES, type LibraryStatus, STATUS_LABELS, statusLabel } from "@/lib/library";
import { MEDIA, MEDIA_TYPES, type MediaType, mediaPath } from "@/lib/media";
import {
  PROFILE_STEP,
  type ProfilePeopleSide,
  profilePath,
  profilePeoplePath,
  profileTabPath,
} from "@/lib/profile";
import { getSession } from "@/lib/session";
import { getQueryClient, trpc } from "@/trpc/server";
import { PersonRow } from "./person-row";
import { TheirScore } from "./their-score";

/** Whose profile a tab belongs to, and whether the person looking is its owner. */
type Owner = { username: string; isOwner: boolean };

type LibraryProps = Owner & { type?: MediaType; status?: LibraryStatus; show?: number };

/** The way to the next rows of a list that has more than are showing. */
function ShowMore({ href }: { href: string }) {
  return (
    <div style={{ display: "flex", justifyContent: "center", marginTop: 28 }}>
      <Link className="btn btn--soft" href={href} scroll={false}>
        Show more
      </Link>
    </div>
  );
}

/** The part of a person's library the viewer may see, with its filters as links. */
export async function ProfileLibrary({ username, isOwner, type, status, show }: LibraryProps) {
  const shown = show ?? PROFILE_STEP;
  // One more than is shown says whether there is more to show.
  const found = await getQueryClient().fetchQuery(
    trpc.profiles.library.queryOptions({ username, type, status, limit: shown + 1 }),
  );
  const entries = found.slice(0, shown);
  const filtered = Boolean(type || status);

  return (
    <>
      <div className="toolbar" style={{ marginTop: 0 }}>
        <LinkSegmented
          label="Filter library by type"
          choices={[
            { href: profilePath(username, undefined, status), label: "All", current: !type },
            ...MEDIA_TYPES.map((option) => ({
              href: profilePath(username, option, status),
              label: MEDIA[option].label,
              current: option === type,
              icon: MEDIA[option].icon,
              iconClassName: `c-${option}`,
            })),
          ]}
        />
        <LinkSegmented
          small
          label="Filter library by status"
          choices={[
            { href: profilePath(username, type), label: "Any status", current: !status },
            ...LIBRARY_STATUSES.map((option) => ({
              href: profilePath(username, type, option),
              label: STATUS_LABELS[option],
              current: option === status,
            })),
          ]}
        />
      </div>
      {entries.length === 0 ? (
        <div className="empty">
          <p>
            {filtered
              ? "Nothing in this library matches these filters."
              : "Nothing in this library yet."}
          </p>
          {filtered ? (
            <Link
              className="btn btn--soft btn--sm mt-4"
              href={profilePath(username)}
              scroll={false}
            >
              Show the whole library
            </Link>
          ) : (
            isOwner && (
              <Link className="btn btn--soft btn--sm mt-4" href="/search">
                Find something to add
              </Link>
            )
          )}
        </div>
      ) : (
        <Wall>
          {entries.map((entry) => (
            <TitleCard
              key={entry.mediaId}
              title={entry}
              meta={
                <>
                  <TheirScore value={entry.rating} username={username} mine={isOwner} />
                  <span>{statusLabel(entry.status, entry.type)}</span>
                </>
              }
            />
          ))}
        </Wall>
      )}
      {found.length > shown && (
        <ShowMore href={profilePath(username, type, status, shown + PROFILE_STEP)} />
      )}
    </>
  );
}

/** A person's reviews that the viewer may see, each beside what it is about. */
export async function ProfileReviews({ username, isOwner, show }: Owner & { show?: number }) {
  const shown = show ?? PROFILE_STEP;
  const found = await getQueryClient().fetchQuery(
    trpc.profiles.reviews.queryOptions({ username, limit: shown + 1 }),
  );
  const reviews = found.slice(0, shown);
  if (reviews.length === 0) {
    return (
      <div className="empty">
        <p>No reviews yet.</p>
        {isOwner && (
          <p className="hint mt-2">Write one from the page of anything you have finished.</p>
        )}
      </div>
    );
  }

  return (
    <>
      <ul style={{ maxWidth: 760 }}>
        {reviews.map((review) => {
          const { episode } = review;
          const titlePath = mediaPath(review.type, review.providerId);
          return (
            <li key={review.id} className="review">
              <Thumb title={review} decorative />
              <div className="min-w-0">
                <div className="review__who">
                  <Link
                    href={
                      episode
                        ? `${titlePath}/seasons/${episode.seasonNumber}/episodes/${episode.episodeNumber}`
                        : titlePath
                    }
                  >
                    {episode ? `${review.title}: ${episode.name}` : review.title}
                  </Link>
                </div>
                <div className="review__when">
                  <Medium type={review.type} /> ·{" "}
                  {episode && `Season ${episode.seasonNumber}, episode ${episode.episodeNumber} · `}
                  {agoLabel(dayOf(new Date(review.createdAt)))}
                </div>
              </div>
              {review.rating !== null && (
                <div className="review__num">
                  <span className="sr-only">Rated </span>
                  {formatRating(review.rating)}
                  <span className="sr-only"> out of 10</span>
                </div>
              )}
              <p className="review__body">{review.body}</p>
            </li>
          );
        })}
      </ul>
      {found.length > shown && (
        <ShowMore href={profileTabPath(username, "reviews", shown + PROFILE_STEP)} />
      )}
    </>
  );
}

/** A person's lists that the viewer may see, as tiles. */
export async function ProfileLists({ username, isOwner }: Owner) {
  const lists = await getQueryClient().fetchQuery(trpc.profiles.lists.queryOptions({ username }));
  if (lists.length === 0) {
    return (
      <div className="empty">
        <p>No lists yet.</p>
        {isOwner && (
          <Link className="btn btn--soft btn--sm mt-4" href="/lists">
            Make a list
          </Link>
        )}
      </div>
    );
  }

  return (
    <div className="tiles">
      {lists.map((list) => (
        <ListTile key={list.id} list={{ ...list, owner: isOwner ? undefined : username }} />
      ))}
    </div>
  );
}

type PeopleProps = { username: string; side: ProfilePeopleSide; show?: number };

const PEOPLE_HEADINGS: Record<ProfilePeopleSide, string> = {
  followers: "Followers",
  following: "Following",
};

/**
 * Who follows a person, or who they follow, each with a way to follow them too. Opened from
 * the counts in the profile's header, and shown under it.
 */
export async function ProfilePeople({ username, side, show }: PeopleProps) {
  const queryClient = getQueryClient();
  const shown = show ?? PROFILE_STEP;
  const follows = side === "followers" ? trpc.follows.followers : trpc.follows.following;
  const [found, session] = await Promise.all([
    queryClient.fetchQuery(follows.queryOptions({ username, limit: shown + 1 })),
    getSession(),
  ]);
  const people = found.people.slice(0, shown);
  const headingId = `profile-${side}`;

  // A visitor cannot follow anyone, so their rows end with nothing.
  const [me, relations] =
    session && people.length > 0
      ? await Promise.all([
          queryClient.fetchQuery(trpc.profiles.me.queryOptions()),
          queryClient.fetchQuery(
            trpc.profiles.relations.queryOptions({
              usernames: people.map((person) => person.username),
            }),
          ),
        ])
      : [null, null];

  return (
    <section className="panel" style={{ marginTop: 22, maxWidth: 640 }} aria-labelledby={headingId}>
      <div className="panel__head">
        <h2 className="label" id={headingId}>
          {PEOPLE_HEADINGS[side]}
        </h2>
        <Link className="link" href={profilePath(username)} scroll={false}>
          Close
        </Link>
      </div>
      {people.length === 0 ? (
        <p className="dim">
          {side === "followers" ? "No followers yet." : "Not following anyone yet."}
        </p>
      ) : (
        <ul>
          {people.map((person) => (
            <PersonRow key={person.username} person={person}>
              {relations &&
                (person.username === me?.username ? (
                  <span className="chip">You</span>
                ) : (
                  <FollowButton
                    username={person.username}
                    name={person.name}
                    initiallyFollowing={relations.following.includes(person.username)}
                    followsYou={relations.followedBy.includes(person.username)}
                  />
                ))}
            </PersonRow>
          ))}
        </ul>
      )}
      {found.people.length > shown && (
        <ShowMore href={profilePeoplePath(username, side, shown + PROFILE_STEP)} />
      )}
    </section>
  );
}
