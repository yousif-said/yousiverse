import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { BecauseRowsPlaceholder } from "@/components/find/because-rows";
import { Shelf, TitleCard, YearMeta } from "@/components/media/title-card";
import { getViewer } from "@/components/shell/viewer";
import { FriendPicker } from "@/components/suggest/friend-picker";
import { HideSuggestion } from "@/components/suggest/hide-suggestion";
import { GenreFilter, genreNamed } from "@/components/ui/genre-filter";
import { Icon } from "@/components/ui/icon";
import { PageHeader } from "@/components/ui/page-header";
import { SectionHead } from "@/components/ui/section-head";
import { TypeFilter } from "@/components/ui/type-filter";
import {
  alreadyLabel,
  chosenFrom,
  type ForUsFilters,
  forUsPath,
  namesOf,
  seenFrom,
  wantedByLabel,
  withMeFrom,
} from "@/lib/for-us";
import { formatRating } from "@/lib/format";
import { MEDIA_TYPES, type MediaType } from "@/lib/media";
import { requireSession } from "@/lib/session";
import { typesFrom, withTypes } from "@/lib/type-filter";
import { getQueryClient, trpc } from "@/trpc/server";

export const metadata: Metadata = {
  title: "For us",
  description: "What you and your friends would enjoy together, and none of you has finished.",
};

export default async function ForUsPage({ searchParams }: PageProps<"/for-us">) {
  const params = await searchParams;
  const asked = chosenFrom(params.with);
  const types = typesFrom(params.types);
  const withMe = withMeFrom(params.me);
  const seen = seenFrom(params.seen);
  const genreAsked = typeof params.genre === "string" ? params.genre : undefined;
  await requireSession(withTypes(forUsPath(asked, withMe, { genre: genreAsked, seen }), types));
  const queryClient = getQueryClient();
  const [friends, viewer, known] = await Promise.all([
    queryClient.fetchQuery(trpc.recommendations.friends.queryOptions()),
    getViewer(),
    queryClient.fetchQuery(trpc.discover.genres.queryOptions({})),
  ]);
  // Anyone named in the address who is not a friend is passed over, and so is an unknown genre.
  const chosen = asked.filter((name) => friends.some((friend) => friend.username === name));
  const genre = genreNamed([...known], genreAsked) ? genreAsked : undefined;
  const filters: ForUsFilters = { genre, seen };

  return (
    <div className="page">
      <PageHeader title="For us" lede="Get recommendations for a group." />

      {friends.length === 0 ? (
        <div className="empty">
          <h2 className="d3">No friends here yet.</h2>
          <Link className="btn btn--primary" href="/people">
            <Icon name="search" />
            Find users
          </Link>
        </div>
      ) : (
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
            <Link
              className="choose__one choose__one--type"
              href={withTypes(forUsPath(chosen, withMe, { genre, seen: !seen }), types)}
              aria-current={seen ? "true" : undefined}
              scroll={false}
            >
              Include what we've seen
              {seen && <Icon name="check" size="sm" />}
            </Link>
          </div>
          {/* Keyed by the question, so changing it shows the placeholder, not the old answer. */}
          <Suspense
            key={`${chosen.join(",")}/${types.join(",")}/${withMe}/${genre}/${seen}`}
            fallback={<BecauseRowsPlaceholder />}
          >
            <Together chosen={chosen} types={types} withMe={withMe} filters={filters} />
          </Suspense>
        </>
      )}
    </div>
  );
}

/** Whose rating a reason names: "you" for the viewer. */
const whose = (username: string, me: string) => (username === me ? "you" : username);

/** Why a title is suggested: "Like Dune, which grace rated 9", or two such titles. */
function reasonFor(because: { title: string; username: string; rating: number }[], me: string) {
  const [first, second] = because;
  if (!first) return undefined;
  if (!second) {
    return (
      <>
        Like <cite>{first.title}</cite>, which {whose(first.username, me)} rated{" "}
        {formatRating(first.rating)}
      </>
    );
  }
  const one = ({ title, username, rating }: typeof first) => (
    <>
      <cite>{title}</cite> ({whose(username, me)}, {formatRating(rating)})
    </>
  );
  return (
    <>
      Like {one(first)} and {one(second)}
    </>
  );
}

/** What the group might like, then what they want. The first can ask a provider the first time. */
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
  const [{ wanted, behind, suggested, genres, withoutFavourites, incomplete }, viewer] =
    await Promise.all([
      getQueryClient().fetchQuery(
        trpc.recommendations.forUs.queryOptions({ usernames: chosen, types, withMe, ...filters }),
      ),
      getViewer(),
    ]);
  const genreFilter = (
    <GenreFilter
      genres={genres}
      chosen={filters.genre}
      hrefFor={(genre) => withTypes(forUsPath(chosen, withMe, { ...filters, genre }), types)}
    />
  );
  /** Who has seen a title already, where that is asked for: "ada finished it." */
  const seenBy = (finishedBy: string[]) =>
    finishedBy.length > 0 && <div>{alreadyLabel({ finishedBy, droppedBy: [] }, me)}.</div>;
  const me = viewer?.username ?? "";
  const group = withMe ? [me, ...chosen] : chosen;
  // "You" when the viewer is one of them, "They" when not, and the one name when it is one friend.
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
  const unheard = namesOf(withoutFavourites.map((username) => whose(username, me)));
  const heard = namesOf(
    group
      .filter((username) => !withoutFavourites.includes(username))
      .map((username) => whose(username, me)),
  );

  if (wanted.length + behind.length + suggested.length === 0) {
    return (
      <>
        {genreFilter}
        <div className="empty section">
          <p>
            {incomplete
              ? "Suggestions could not be loaded right now. Try again in a little while."
              : filters.genre
                ? "Nothing here matches these filters."
                : `Nothing yet for ${namesOf(group.map((username) => whose(username, me)))}.`}
          </p>
        </div>
      </>
    );
  }

  return (
    <>
      {genreFilter}
      {suggested.length > 0 && (
        <section className="section" aria-labelledby="suggested-h">
          <SectionHead title={words.might} id="suggested-h" />
          <Shelf>
            {suggested.map((title) => (
              <TitleCard
                key={`${title.type}:${title.providerId}`}
                title={title}
                meta={
                  <>
                    <YearMeta title={title} />
                    <HideSuggestion title={title} />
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
          </Shelf>
          {withoutFavourites.length > 0 && (
            <p className="note mt-5">
              <Icon name="info" size="sm" />
              <span>
                Nothing rated 7 or higher by {unheard} yet.
                {heard && ` Suggestions are based on what ${heard} rated highly.`}
              </span>
            </p>
          )}
        </section>
      )}
      {wanted.length + behind.length > 0 && (
        <section className="section" aria-labelledby="wanted-h">
          <SectionHead title={words.wantLists} id="wanted-h" />
          <Shelf>
            {wanted.map((title) => (
              <TitleCard
                key={title.mediaId}
                title={title}
                meta={<YearMeta title={title} />}
                why={
                  <>
                    {wantedByLabel(title.wantedBy, title.everyone, me)}
                    {seenBy(title.finishedBy)}
                  </>
                }
              />
            ))}
            {/* Last: what some of them want and another has already been through. */}
            {behind.map((title) => (
              <TitleCard
                key={title.mediaId}
                title={title}
                meta={<YearMeta title={title} />}
                why={`${wantedByLabel(title.wantedBy, false, me)}. ${alreadyLabel(title, me)}.`}
              />
            ))}
          </Shelf>
        </section>
      )}
      {incomplete && (
        <p role="status" className="note section">
          <Icon name="info" size="sm" />
          <span>Some suggestions could not be loaded right now. Try again in a little while.</span>
        </p>
      )}
    </>
  );
}
