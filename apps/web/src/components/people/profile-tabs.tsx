import Link from "next/link";
import { Thumb } from "@/components/media/artwork";
import { Medium } from "@/components/media/medium";
import { TitleCard, Wall } from "@/components/media/title-card";
import { Spoiler } from "@/components/title/spoiler";
import { ClubTile } from "@/components/together/club-tile";
import { ListTile } from "@/components/together/list-tile";
import { GenreFilter } from "@/components/ui/genre-filter";
import { LinkSegmented } from "@/components/ui/link-tabs";
import { ShowMore } from "@/components/ui/show-more";
import { agoLabel, dayOf } from "@/lib/days";
import { formatRating } from "@/lib/format";
import { LIBRARY_STATUSES, type LibraryStatus, STATUS_LABELS, statusLabel } from "@/lib/library";
import { MEDIA, type MediaType, mediaPath } from "@/lib/media";
import { PROFILE_STEP, type ProfileTab, profilePath, profileTabPath } from "@/lib/profile";
import { getQueryClient, trpc } from "@/trpc/server";
import { TheirScore } from "./their-score";

/** Whose profile a tab belongs to, and whether the person looking is its owner. */
type Owner = {
  username: string;
  isOwner: boolean;
  /** The owner asked to see their profile as everyone else does. */
  asOthers?: true;
};

type LibraryProps = Owner & {
  type?: MediaType;
  status?: LibraryStatus;
  genre?: string;
  show?: number;
};

type TabAsked = {
  username: string;
  asOthers?: true;
  type?: MediaType;
  status?: LibraryStatus;
  show?: number;
  genre?: string;
};

// One more than is shown says whether there is more to show.
const limitFor = (show?: number) => (show ?? PROFILE_STEP) + 1;

/** What each tab asks the API for. */
const tabQueries = {
  library: ({ username, asOthers, type, status, show, genre }: TabAsked) =>
    trpc.profiles.library.queryOptions({
      username,
      asOthers,
      type,
      status,
      genre,
      limit: limitFor(show),
    }),
  reviews: ({ username, asOthers, show }: TabAsked) =>
    trpc.profiles.reviews.queryOptions({ username, asOthers, limit: limitFor(show) }),
  lists: ({ username, asOthers }: TabAsked) =>
    trpc.profiles.lists.queryOptions({ username, asOthers }),
  clubs: ({ username, asOthers }: TabAsked) =>
    trpc.profiles.clubs.queryOptions({ username, asOthers }),
};

/**
 * Starts a tab's query without waiting for it. The profile page does this beside the profile's
 * own lookup, so the tab need not wait for that first.
 */
export function prefetchTab(tab: ProfileTab, asked: TabAsked): void {
  const queryClient = getQueryClient();
  switch (tab) {
    case "library":
      void queryClient.prefetchQuery(tabQueries.library(asked));
      return;
    case "reviews":
      void queryClient.prefetchQuery(tabQueries.reviews(asked));
      return;
    case "lists":
      void queryClient.prefetchQuery(tabQueries.lists(asked));
      return;
    case "clubs":
      void queryClient.prefetchQuery(tabQueries.clubs(asked));
      return;
  }
}

/** The part of a person's library the viewer may see, with its filters as links. */
export async function ProfileLibrary({
  username,
  isOwner,
  asOthers,
  type,
  status,
  genre,
  show,
}: LibraryProps) {
  const shown = show ?? PROFILE_STEP;
  const queryClient = getQueryClient();
  // The profile has already asked for its stats, which count the titles of each medium shown.
  const [found, stats, genres] = await Promise.all([
    queryClient.fetchQuery(tabQueries.library({ username, asOthers, type, status, show, genre })),
    queryClient.fetchQuery(trpc.profiles.stats.queryOptions({ username, asOthers })),
    queryClient.fetchQuery(trpc.profiles.libraryGenres.queryOptions({ username, asOthers, type })),
  ]);
  const entries = found.slice(0, shown);
  const filtered = Boolean(type || status || genre);

  return (
    <>
      {/* The profile's own tabs are the one split of the page; these only narrow what is under it. */}
      <div className="toolbar toolbar--first">
        <LinkSegmented
          small
          label="Filter library by type"
          choices={[
            {
              href: profilePath(username, undefined, status, undefined, asOthers, genre),
              label: "Everything",
              current: !type,
            },
            ...stats.media.map((medium) => ({
              href: profilePath(username, medium.type, status, undefined, asOthers, genre),
              label: MEDIA[medium.type].label,
              count: medium.titles,
              current: medium.type === type,
              icon: MEDIA[medium.type].icon,
              iconClassName: medium.type === type ? undefined : `c-${medium.type}`,
            })),
          ]}
        />
        <LinkSegmented
          small
          label="Filter library by status"
          choices={[
            {
              href: profilePath(username, type, undefined, undefined, asOthers, genre),
              label: "Any status",
              current: !status,
            },
            ...LIBRARY_STATUSES.map((option) => ({
              href: profilePath(username, type, option, undefined, asOthers, genre),
              label: STATUS_LABELS[option],
              current: option === status,
            })),
          ]}
        />
        <GenreFilter
          genres={genres}
          chosen={genre}
          hrefFor={(to) => profilePath(username, type, status, undefined, asOthers, to)}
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
              className="btn btn--soft btn--sm"
              href={profilePath(username, undefined, undefined, undefined, asOthers)}
              scroll={false}
            >
              Show the whole library
            </Link>
          ) : (
            isOwner && (
              <Link className="btn btn--soft btn--sm" href="/search">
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
                  {!type && <Medium type={entry.type} label={false} />}
                  <TheirScore value={entry.rating} username={username} mine={isOwner} />
                  <span>{statusLabel(entry.status, entry.type)}</span>
                </>
              }
            />
          ))}
        </Wall>
      )}
      {found.length > shown && (
        <ShowMore
          href={profilePath(username, type, status, shown + PROFILE_STEP, asOthers, genre)}
        />
      )}
    </>
  );
}

/** A person's reviews that the viewer may see, each beside what it is about. */
export async function ProfileReviews({
  username,
  isOwner,
  asOthers,
  show,
}: Owner & { show?: number }) {
  const shown = show ?? PROFILE_STEP;
  const found = await getQueryClient().fetchQuery(tabQueries.reviews({ username, asOthers, show }));
  const reviews = found.slice(0, shown);
  if (reviews.length === 0) {
    return (
      <div className="empty">
        <p>No reviews yet.{isOwner && " Write one from the page of anything you have finished."}</p>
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
                    {review.title}
                    {episode && ` “${episode.name}”`}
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
              <p className="review__body">
                <Spoiler kept={review.kept}>{review.body}</Spoiler>
              </p>
            </li>
          );
        })}
      </ul>
      {found.length > shown && (
        <ShowMore href={profileTabPath(username, "reviews", shown + PROFILE_STEP, asOthers)} />
      )}
    </>
  );
}

/** A person's lists that the viewer may see, as tiles. */
export async function ProfileLists({ username, isOwner, asOthers }: Owner) {
  const lists = await getQueryClient().fetchQuery(tabQueries.lists({ username, asOthers }));
  if (lists.length === 0) {
    return (
      <div className="empty">
        <p>No lists yet.</p>
        {isOwner && (
          <Link className="btn btn--soft btn--sm" href="/lists">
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

/** The clubs a person is in that the viewer may see, as tiles. */
export async function ProfileClubs({ username, isOwner, asOthers }: Owner) {
  const clubs = await getQueryClient().fetchQuery(tabQueries.clubs({ username, asOthers }));
  if (clubs.length === 0) {
    return (
      <div className="empty">
        <p>No clubs yet.</p>
        {isOwner && (
          <Link className="btn btn--soft btn--sm" href="/clubs">
            Find a club
          </Link>
        )}
      </div>
    );
  }

  return (
    <div className="tiles">
      {clubs.map((club) => (
        <ClubTile key={club.id} club={club} joined={club.isMember} />
      ))}
    </div>
  );
}
