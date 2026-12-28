import { isEra } from "@yousiverse/api/words";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { BecauseRowsPlaceholder } from "@/components/find/because-rows";
import { StatusMenu } from "@/components/media/status-menu";
import { Shelf, TitleCard, Wall, YearMeta } from "@/components/media/title-card";
import { UserNames } from "@/components/people/user-names";
import { getMe } from "@/components/shell/viewer";
import { FriendPicker } from "@/components/suggest/friend-picker";
import { HideSuggestion } from "@/components/suggest/hide-suggestion";
import { EraFilter } from "@/components/ui/era-filter";
import { FilterToggle } from "@/components/ui/filter-toggle";
import { GenreFilter, genreNamed } from "@/components/ui/genre-filter";
import { Icon } from "@/components/ui/icon";
import { PageHeader } from "@/components/ui/page-header";
import { Pager, pageFrom } from "@/components/ui/pager";
import { SectionHead } from "@/components/ui/section-head";
import { TypeFilter } from "@/components/ui/type-filter";
import { eraHrefs } from "@/lib/eras";
import {
  chosenFrom,
  type ForUsFilters,
  type ForUsPart,
  forUsPath,
  partFrom,
  seenFrom,
  wantedByWords,
  withMeFrom,
} from "@/lib/for-us";
import { formatRating } from "@/lib/format";
import { getMarks } from "@/lib/marks";
import { MEDIA_TYPES, type MediaType } from "@/lib/media";
import { requireSession } from "@/lib/session";
import { typesFrom, withTypes } from "@/lib/type-filter";
import { getQueryClient, trpc } from "@/trpc/server";

export const metadata: Metadata = {
  title: "For us",
  description: "Picks for you and your friends that none of you have finished",
};

const MAX_PAGES = 20;

export default async function ForUsPage({ searchParams }: PageProps<"/for-us">) {
  const params = await searchParams;
  const asked = chosenFrom(params.with);
  const types = typesFrom(params.types);
  const withMe = withMeFrom(params.me);
  const seen = seenFrom(params.seen);
  const genreAsked = typeof params.genre === "string" ? params.genre : undefined;
  const era = isEra(params.era) ? params.era : undefined;
  const all = partFrom(params.show);
  const page = pageFrom(params.page, MAX_PAGES);
  await requireSession(
    withTypes(forUsPath(asked, withMe, { genre: genreAsked, seen, era, all, page }), types),
  );
  const queryClient = getQueryClient();
  const [friends, viewer, known] = await Promise.all([
    queryClient.fetchQuery(trpc.recommendations.friends.queryOptions()),
    getMe(),
    queryClient.fetchQuery(trpc.discover.genres.queryOptions({})),
  ]);
  const chosen = asked.filter((name) => friends.some((friend) => friend.username === name));
  const genre = genreNamed([...known], genreAsked) ? genreAsked : undefined;
  const filters: ForUsFilters = { genre, seen, era };

  return (
    <div className="page">
      <PageHeader title="For us" lede="Find something to watch, play, or read together" />

      {friends.length === 0 ? (
        <div className="empty">
          <h2 className="d3">No friends yet</h2>
          <Link className="btn btn--primary" href="/people">
            <Icon name="search" />
            Find users
          </Link>
        </div>
      ) : (
        <div className="panel for-us-picker">
          <span className="label block mb-3">Pick your group</span>
          <FriendPicker
            viewer={{
              username: viewer?.username ?? "",
              name: viewer?.name ?? null,
              picture: viewer?.picture ?? null,
            }}
            friends={friends}
            chosen={chosen}
            withMe={withMe}
            types={types}
            filters={filters}
          />
        </div>
      )}

      {friends.length > 0 && chosen.length === 0 && (
        <div className="empty section--tight">
          <p>Add a friend above</p>
        </div>
      )}
      {chosen.length > 0 && (
        <>
          <div className="toolbar section--tight">
            <TypeFilter
              offered={MEDIA_TYPES}
              chosen={types}
              hrefFor={(next) => withTypes(forUsPath(chosen, withMe, filters), next)}
              label="Only some kinds of title"
            />
            <FilterToggle
              href={withTypes(forUsPath(chosen, withMe, { ...filters, seen: !seen }), types)}
              active={seen}
              label="Include what we've seen"
            />
          </div>
          <Suspense
            key={`${chosen.join(",")}/${types.join(",")}/${withMe}/${genre}/${seen}/${era}/${all}/${page}`}
            fallback={<BecauseRowsPlaceholder />}
          >
            <Together
              chosen={chosen}
              types={types}
              withMe={withMe}
              filters={{ ...filters, all, page }}
            />
          </Suspense>
        </>
      )}
    </div>
  );
}

type Seen = { finishedBy: string[]; droppedBy: string[] };

function Already({ title: { finishedBy, droppedBy }, me }: { title: Seen; me: string }) {
  return (
    <>
      {finishedBy.length > 0 && (
        <>
          <UserNames usernames={finishedBy} me={me} opening /> finished it
        </>
      )}
      {finishedBy.length > 0 && droppedBy.length > 0 && " and "}
      {droppedBy.length > 0 && (
        <>
          <UserNames usernames={droppedBy} me={me} opening={finishedBy.length === 0} /> didn't
          finish it
        </>
      )}
      .
    </>
  );
}

function WantedBy({
  wantedBy,
  everyone,
  me,
}: {
  wantedBy: string[];
  everyone: boolean;
  me: string;
}) {
  const { usernames, words } = wantedByWords(wantedBy, everyone, me);
  return (
    <>
      <UserNames usernames={usernames} me={me} opening />
      {words}
    </>
  );
}

function reasonFor(because: { title: string; username: string; rating: number }[], me: string) {
  const [first, second] = because;
  if (!first) return undefined;
  if (!second) {
    return (
      <>
        Like <cite>{first.title}</cite>, which <UserNames usernames={[first.username]} me={me} />{" "}
        rated {formatRating(first.rating)}
      </>
    );
  }
  const one = ({ title, username, rating }: typeof first) => (
    <>
      <cite>{title}</cite> (<UserNames usernames={[username]} me={me} />, {formatRating(rating)})
    </>
  );
  return (
    <>
      Like {one(first)} and {one(second)}
    </>
  );
}

async function Together({
  chosen,
  types,
  withMe,
  filters,
}: {
  chosen: string[];
  types: MediaType[];
  withMe: boolean;
  filters: ForUsFilters;
}) {
  const { all, page = 1, ...narrowed } = filters;
  const [found, viewer] = await Promise.all([
    getQueryClient().fetchQuery(
      trpc.recommendations.forUs.queryOptions({ usernames: chosen, types, withMe, ...filters }),
    ),
    getMe(),
  ]);
  const { wanted, behind, moreWanted, suggested, moreSuggested } = found;
  const { genres, withoutFavourites, incomplete } = found;
  const pathTo = (more: ForUsFilters) =>
    withTypes(forUsPath(chosen, withMe, { ...narrowed, ...more }), types);
  const seeAll = (part: ForUsPart) => ({ href: pathTo({ all: part }), label: "See all" });
  const Cards = all ? Wall : Shelf;
  const marks = await getMarks([...wanted, ...behind].map((title) => title.mediaId));
  const genreFilter = (
    <div className="toolbar toolbar--first mt-4">
      <div className="toolbar__group">
        {genres.length > 0 && (
          <GenreFilter
            genres={genres}
            chosen={filters.genre}
            hrefFor={(genre) => pathTo({ all, genre })}
          />
        )}
        <EraFilter chosen={filters.era} hrefs={eraHrefs((era) => pathTo({ all, era }))} />
      </div>
    </div>
  );
  const seenBy = (finishedBy: string[]) =>
    finishedBy.length > 0 && (
      <div>
        <Already title={{ finishedBy, droppedBy: [] }} me={me} />
      </div>
    );
  const me = viewer?.username ?? "";
  const group = withMe ? [me, ...chosen] : chosen;
  const words = withMe
    ? {
        might: group.length === 2 ? "You might both like" : "You might all like",
        wantLists: "On your want lists",
      }
    : {
        might:
          group.length === 1
            ? `${chosen[0]} might like`
            : group.length === 2
              ? "They might both like"
              : "They might all like",
        wantLists: group.length === 1 ? `On ${chosen[0]}'s want list` : "On their want lists",
      };
  const nothingYet = (
    <>
      Nothing yet for <UserNames usernames={group} me={me} />
    </>
  );
  const heard = group.filter((username) => !withoutFavourites.includes(username));

  if (wanted.length + behind.length + suggested.length === 0) {
    return (
      <>
        {genreFilter}
        <div className="empty section">
          <p>
            {incomplete
              ? "Suggestions couldn't load. Try again."
              : filters.era
                ? "Nothing matches these filters"
                : filters.genre
                  ? "Nothing in this genre"
                  : nothingYet}
          </p>
        </div>
      </>
    );
  }

  return (
    <>
      {genreFilter}
      {all && (
        <Link className="btn btn--soft btn--sm mt-4" href={pathTo({})}>
          <Icon name="arrow-l" size="sm" />
          Everything for <UserNames usernames={group} me={me} linked={false} />
        </Link>
      )}
      {suggested.length > 0 && (
        <section className="section fy-studio" aria-labelledby="suggested-h">
          <SectionHead
            title={words.might}
            id="suggested-h"
            more={!all && moreSuggested ? seeAll("suggested") : undefined}
          />
          <Cards>
            {suggested.map((title) => (
              <TitleCard
                key={`${title.type}:${title.providerId}`}
                title={title}
                meta={
                  <>
                    <YearMeta title={title} />
                    <span className="card__acts">
                      <StatusMenu
                        type={title.type}
                        providerId={title.providerId}
                        title={title.title}
                        releaseDate={title.releaseDate}
                        releaseYear={title.releaseYear}
                      />
                      <HideSuggestion title={title} />
                    </span>
                  </>
                }
                why={
                  <>
                    {reasonFor(title.because, me)}
                    {seenBy(title.finishedBy)}
                  </>
                }
              />
            ))}
          </Cards>
          {withoutFavourites.length > 0 && (
            <p className="note mt-5">
              <Icon name="info" size="sm" />
              <span>
                Nothing rated 7 or higher by <UserNames usernames={withoutFavourites} me={me} />{" "}
                yet.
                {heard.length > 0 && (
                  <>
                    {" "}
                    Suggestions are based on what <UserNames usernames={heard} me={me} /> rated
                    highly.
                  </>
                )}
              </span>
            </p>
          )}
        </section>
      )}
      {wanted.length + behind.length > 0 && (
        <section className="section fy-studio" aria-labelledby="wanted-h">
          <SectionHead
            title={words.wantLists}
            id="wanted-h"
            more={!all && moreWanted ? seeAll("wanted") : undefined}
          />
          <Cards>
            {wanted.map((title) => (
              <TitleCard
                key={title.mediaId}
                title={title}
                status={marks.status.get(title.mediaId)}
                meta={
                  <>
                    <YearMeta title={title} />
                    <span className="card__acts">
                      <StatusMenu
                        mediaId={title.mediaId}
                        type={title.type}
                        title={title.title}
                        releaseDate={title.releaseDate}
                        releaseYear={title.releaseYear}
                        status={marks.status.get(title.mediaId)}
                      />
                    </span>
                  </>
                }
                why={
                  <>
                    <WantedBy wantedBy={title.wantedBy} everyone={title.everyone} me={me} />
                    {seenBy(title.finishedBy)}
                  </>
                }
              />
            ))}
            {behind.map((title) => (
              <TitleCard
                key={title.mediaId}
                title={title}
                status={marks.status.get(title.mediaId)}
                meta={
                  <>
                    <YearMeta title={title} />
                    <span className="card__acts">
                      <StatusMenu
                        mediaId={title.mediaId}
                        type={title.type}
                        title={title.title}
                        releaseDate={title.releaseDate}
                        releaseYear={title.releaseYear}
                        status={marks.status.get(title.mediaId)}
                      />
                    </span>
                  </>
                }
                why={
                  <>
                    <WantedBy wantedBy={title.wantedBy} everyone={false} me={me} />.{" "}
                    <Already title={title} me={me} />
                  </>
                }
              />
            ))}
          </Cards>
        </section>
      )}
      {all && (
        <Pager
          label="Suggestions"
          page={page}
          more={moreWanted || moreSuggested}
          hrefFor={(to) => pathTo({ all, page: to })}
        />
      )}
      {incomplete && (
        <p role="status" className="note section">
          <Icon name="info" size="sm" />
          <span>Some suggestions couldn't load. Try again.</span>
        </p>
      )}
    </>
  );
}
