import Link from "next/link";
import { PhoneFilters } from "@/components/library/phone-filters";
import { Thumb } from "@/components/media/artwork";
import { Medium } from "@/components/media/medium";
import { StatusMenu } from "@/components/media/status-menu";
import { TitleCard, Wall } from "@/components/media/title-card";
import { Spoiler } from "@/components/title/spoiler";
import { ClubTile } from "@/components/together/club-tile";
import { ListTile } from "@/components/together/list-tile";
import { LinkSegmented } from "@/components/ui/link-tabs";
import { Reactions } from "@/components/ui/reactions";
import { ShowMore } from "@/components/ui/show-more";
import { SortMenu } from "@/components/ui/sort-menu";
import { agoLabel, dayOf } from "@/lib/days";
import { formatRating } from "@/lib/format";
import { LIBRARY_STATUSES, type LibraryStatus, STATUS_LABELS, statusLabel } from "@/lib/library";
import { getMarks } from "@/lib/marks";
import { MEDIA, type MediaType, mediaPath } from "@/lib/media";
import {
  PROFILE_SORT_LABELS,
  PROFILE_SORTS,
  PROFILE_STEP,
  type ProfileSort,
  type ProfileTab,
  profilePath,
  profileTabPath,
} from "@/lib/profile";
import { getQueryClient, trpc } from "@/trpc/server";
import { TheirScore } from "./their-score";

type Owner = {
  username: string;
  isOwner: boolean;
  asOthers?: true;
};

type LibraryProps = Owner & {
  canEditStatus?: boolean;
  type?: MediaType;
  status?: LibraryStatus;
  sort?: ProfileSort;
  show?: number;
};

type TabAsked = {
  username: string;
  asOthers?: true;
  type?: MediaType;
  status?: LibraryStatus;
  sort?: ProfileSort;
  show?: number;
};

const limitFor = (show?: number) => (show ?? PROFILE_STEP) + 1;

const tabQueries = {
  library: ({ username, asOthers, type, status, sort, show }: TabAsked) =>
    trpc.profiles.library.queryOptions({
      username,
      asOthers,
      type,
      status,
      sort,
      limit: limitFor(show),
    }),
  reviews: ({ username, asOthers, show }: TabAsked) =>
    trpc.profiles.reviews.queryOptions({ username, asOthers, limit: limitFor(show) }),
  lists: ({ username, asOthers }: TabAsked) =>
    trpc.profiles.lists.queryOptions({ username, asOthers }),
  clubs: ({ username, asOthers }: TabAsked) =>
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

export async function ProfileLibrary({
  username,
  isOwner,
  asOthers,
  canEditStatus = false,
  type,
  status,
  sort = "rating",
  show,
}: LibraryProps) {
  const shown = show ?? PROFILE_STEP;
  const queryClient = getQueryClient();
  const [found, stats] = await Promise.all([
    queryClient.fetchQuery(tabQueries.library({ username, asOthers, type, status, sort, show })),
    queryClient.fetchQuery(trpc.profiles.stats.queryOptions({ username, asOthers })),
  ]);
  const entries = found.slice(0, shown);
  const viewerMarks =
    canEditStatus && !isOwner ? await getMarks(entries.map((entry) => entry.mediaId)) : null;
  const filtered = Boolean(type || status);

  return (
    <>
      <PhoneFilters
        chosen={[
          ...(type ? [MEDIA[type].label] : []),
          ...(status ? [STATUS_LABELS[status]] : []),
          ...(sort === "rating" ? [] : [PROFILE_SORT_LABELS[sort]]),
        ]}
      >
        <div className="toolbar toolbar--first">
          <div className="toolbar__group max-w-full min-w-0">
            <LinkSegmented
              small
              label="Filter library by type"
              choices={[
                {
                  href: profilePath(username, undefined, status, undefined, asOthers, sort),
                  label: "Everything",
                  current: !type,
                },
                ...stats.media.map((medium) => ({
                  href: profilePath(username, medium.type, status, undefined, asOthers, sort),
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
                  href: profilePath(username, type, undefined, undefined, asOthers, sort),
                  label: "Any status",
                  current: !status,
                },
                ...LIBRARY_STATUSES.map((option) => ({
                  href: profilePath(username, type, option, undefined, asOthers, sort),
                  label: STATUS_LABELS[option],
                  current: option === status,
                })),
              ]}
            />
          </div>
          <div className="toolbar__group max-w-full min-w-0">
            <SortMenu
              label="Sort library"
              chosen={sort}
              choices={PROFILE_SORTS.map((option) => ({
                value: option,
                label: PROFILE_SORT_LABELS[option],
                href: profilePath(username, type, status, undefined, asOthers, option),
              }))}
            />
          </div>
        </div>
      </PhoneFilters>
      {entries.length === 0 ? (
        <div className="empty">
          <p>
            {filtered
              ? "Nothing in this library matches these filters"
              : "Nothing in this library yet"}
          </p>
          {filtered ? (
            <Link
              className="btn btn--soft btn--sm"
              href={profilePath(username, undefined, undefined, undefined, asOthers, sort)}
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
              status={isOwner ? undefined : viewerMarks?.status.get(entry.mediaId)}
              meta={
                <>
                  {!type && <Medium type={entry.type} label={false} />}
                  <TheirScore value={entry.rating} username={username} mine={isOwner} />
                  <span>{statusLabel(entry.status, entry.type)}</span>
                  {canEditStatus && (
                    <span className="card__acts">
                      <StatusMenu
                        mediaId={entry.mediaId}
                        type={entry.type}
                        title={entry.title}
                        releaseDate={entry.releaseDate}
                        status={isOwner ? entry.status : viewerMarks?.status.get(entry.mediaId)}
                        rating={
                          isOwner ? entry.rating : (viewerMarks?.rating.get(entry.mediaId) ?? null)
                        }
                      />
                    </span>
                  )}
                </>
              }
            />
          ))}
        </Wall>
      )}
      {found.length > shown && (
        <ShowMore
          href={profilePath(username, type, status, shown + PROFILE_STEP, asOthers, sort)}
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
        <ShowMore href={profileTabPath(username, "reviews", shown + PROFILE_STEP, asOthers)} />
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
