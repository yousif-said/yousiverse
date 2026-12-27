import Link from "next/link";
import { LibraryFilters } from "@/components/library/library-filters";
import { Thumb } from "@/components/media/artwork";
import { Medium } from "@/components/media/medium";
import { Score } from "@/components/media/score";
import { StatusMenu } from "@/components/media/status-menu";
import { TitleCard, Wall } from "@/components/media/title-card";
import { Spoiler } from "@/components/title/spoiler";
import { ClubTile } from "@/components/together/club-tile";
import { ListTile } from "@/components/together/list-tile";
import { Avatar } from "@/components/ui/avatar";
import { Reactions } from "@/components/ui/reactions";
import { ShowMore } from "@/components/ui/show-more";
import { agoLabel, dayOf } from "@/lib/days";
import { formatRating } from "@/lib/format";
import { episodeLabel } from "@/lib/home";
import { type LibraryStatus, statusLabel } from "@/lib/library";
import type { filtersFrom } from "@/lib/library-view";
import { getMarks } from "@/lib/marks";
import { type MediaType, mediaPath } from "@/lib/media";
import { PROFILE_STEP, type ProfileTab, profilePath } from "@/lib/profile";
import { getQueryClient, trpc } from "@/trpc/server";
import { TheirScore } from "./their-score";

type Person = { username: string; name: string; picture: string | null };

type Owner = {
  username: string;
  isOwner: boolean;
  asOthers?: true;
};

type Filters = ReturnType<typeof filtersFrom>;

type LibraryProps = Omit<Owner, "username"> & {
  owner: Person;
  canEditStatus?: boolean;
  filters: Filters;
  show?: number;
};

type TabAsked = {
  username: string;
  asOthers?: true;
  filters: Filters;
  show?: number;
};

type Owned = Pick<TabAsked, "username" | "asOthers">;

const limitFor = (show?: number) => (show ?? PROFILE_STEP) + 1;

const tabQueries = {
  library: ({ username, asOthers, filters, show }: TabAsked) =>
    trpc.profiles.library.queryOptions({ username, asOthers, ...filters, limit: limitFor(show) }),
  reviews: ({ username, asOthers, show }: Omit<TabAsked, "filters">) =>
    trpc.profiles.reviews.queryOptions({ username, asOthers, limit: limitFor(show) }),
  lists: ({ username, asOthers }: Owned) =>
    trpc.profiles.lists.queryOptions({ username, asOthers }),
  clubs: ({ username, asOthers }: Owned) =>
    trpc.profiles.clubs.queryOptions({ username, asOthers }),
};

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

type EntryMetaProps = {
  entry: { type: MediaType; status: LibraryStatus; rating: number | null };
  owner: Person;
  isOwner: boolean;
};

type MineProps = { status: LibraryStatus; rating: number | undefined; type: MediaType };

/** Whose status and rating a card shows: theirs under their picture, the viewer's own beside "You". */
function EntryMeta({ entry, owner, isOwner }: EntryMetaProps) {
  const theirs = (
    <>
      <TheirScore value={entry.rating} username={owner.username} mine={isOwner} />
      <span>{statusLabel(entry.status, entry.type)}</span>
    </>
  );
  if (isOwner) {
    return (
      <>
        <Medium type={entry.type} label={false} />
        {theirs}
      </>
    );
  }
  return (
    <>
      <Avatar
        username={owner.username}
        name={owner.name}
        picture={owner.picture}
        size={20}
        title={`@${owner.username}'s rating and status`}
      />
      <span className="sr-only">{owner.username}: </span>
      {theirs}
    </>
  );
}

function Mine({ status, rating, type }: MineProps) {
  return (
    <>
      You: <Score value={rating} /> {statusLabel(status, type)}
    </>
  );
}

export async function ProfileLibrary({
  owner,
  isOwner,
  asOthers,
  canEditStatus = false,
  filters,
  show,
}: LibraryProps) {
  const { username } = owner;
  const { type, status, genre, era, sort } = filters;
  const shown = show ?? PROFILE_STEP;
  const queryClient = getQueryClient();
  const [found, stats, genres] = await Promise.all([
    queryClient.fetchQuery(tabQueries.library({ username, asOthers, filters, show })),
    queryClient.fetchQuery(trpc.profiles.stats.queryOptions({ username, asOthers })),
    queryClient.fetchQuery(trpc.profiles.genres.queryOptions({ username, asOthers, type })),
  ]);
  const entries = found.slice(0, shown);
  const marks =
    canEditStatus && !isOwner ? await getMarks(entries.map((entry) => entry.mediaId)) : null;
  const filtered = Boolean(type || status || genre || era);

  return (
    <>
      <LibraryFilters
        chosen={filters}
        hrefFor={(change) => profilePath(username, { ...filters, asOthers, ...change })}
        types={stats.media.map((medium) => ({ type: medium.type, count: medium.titles }))}
        genres={genres}
        ratingLabel={isOwner ? "Your rating" : "Their rating"}
      />
      {entries.length === 0 ? (
        <div className="empty">
          <p>{filtered ? "Nothing matches these filters" : "Nothing in this library yet"}</p>
          {filtered ? (
            <Link
              className="btn btn--soft btn--sm"
              href={profilePath(username, { asOthers, sort })}
              scroll={false}
            >
              Show everything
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
          {entries.map((entry) => {
            const mine = isOwner ? entry.status : marks?.status.get(entry.mediaId);
            return (
              <TitleCard
                key={entry.mediaId}
                title={entry}
                meta={
                  <>
                    <EntryMeta entry={entry} owner={owner} isOwner={isOwner} />
                    {canEditStatus && (
                      <span className="card__acts">
                        <StatusMenu
                          mediaId={entry.mediaId}
                          type={entry.type}
                          title={entry.title}
                          releaseDate={entry.releaseDate}
                          releaseYear={entry.releaseYear}
                          status={mine}
                        />
                      </span>
                    )}
                  </>
                }
                why={
                  !isOwner &&
                  mine && (
                    <Mine
                      status={mine}
                      rating={marks?.rating.get(entry.mediaId)}
                      type={entry.type}
                    />
                  )
                }
              />
            );
          })}
        </Wall>
      )}
      {found.length > shown && (
        <ShowMore
          href={profilePath(username, { ...filters, asOthers, show: shown + PROFILE_STEP })}
        />
      )}
    </>
  );
}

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
        <p>No reviews yet{isOwner ? ". Write one from any title you have finished" : ""}</p>
      </div>
    );
  }

  return (
    <>
      <ul className="review-list">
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
                  {episode && `${episodeLabel(episode.seasonNumber, episode.episodeNumber)} · `}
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
              <div className="review__body review__foot">
                <Reactions
                  kind="review"
                  id={review.id}
                  likes={review.likes}
                  dislikes={review.dislikes}
                  liked={review.liked}
                  mine={review.mine}
                />
              </div>
            </li>
          );
        })}
      </ul>
      {found.length > shown && (
        <ShowMore
          href={profilePath(username, { tab: "reviews", show: shown + PROFILE_STEP, asOthers })}
        />
      )}
    </>
  );
}

export async function ProfileLists({ username, isOwner, asOthers }: Owner) {
  const lists = await getQueryClient().fetchQuery(tabQueries.lists({ username, asOthers }));
  if (lists.length === 0) {
    return (
      <div className="empty">
        <p>No lists yet</p>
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

export async function ProfileClubs({ username, isOwner, asOthers }: Owner) {
  const clubs = await getQueryClient().fetchQuery(tabQueries.clubs({ username, asOthers }));
  if (clubs.length === 0) {
    return (
      <div className="empty">
        <p>No clubs yet</p>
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
