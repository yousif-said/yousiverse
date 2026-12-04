import type { Metadata } from "next";
import { Suspense } from "react";
import { SearchField } from "@/components/find/search-field";
import { FollowButton } from "@/components/follow-button";
import { Activity } from "@/components/people/activity";
import { PersonRow, relationOf } from "@/components/people/person-row";
import { PeopleBones } from "@/components/states/page-skeletons";
import { LinkTabs } from "@/components/ui/link-tabs";
import { PageHeader } from "@/components/ui/page-header";
import { SectionHead } from "@/components/ui/section-head";
import { ShowMore } from "@/components/ui/show-more";
import { requireSession } from "@/lib/session";
import { getQueryClient, trpc } from "@/trpc/server";

export const metadata: Metadata = { title: "People" };

const SIDES = ["friends", "following", "followers"] as const;
type Side = (typeof SIDES)[number];
const SIDE_LABELS: Record<Side, string> = {
  friends: "Friends",
  following: "Following",
  followers: "Followers",
};
/** How many of a list show beside the activity before "Show more". */
const PEOPLE_SHOWN = 8;
const EMPTY: Record<Side, string> = {
  friends: "No friends yet",
  following: "Not following anyone yet",
  followers: "No followers yet",
};

/** A page marker from the address bar, if it is one the activity can use. */
const markerOf = (value: string | string[] | undefined) =>
  typeof value === "string" && !Number.isNaN(Date.parse(value))
    ? new Date(value).toISOString()
    : undefined;
const queryOf = (q: string | string[] | undefined) =>
  (typeof q === "string" ? q : "").trim().slice(0, 50);
const sidePath = (side: Side) => (side === "friends" ? "/people" : `/people?show=${side}`);

type Person = { username: string; name: string };
type Relations = { following: string[]; followedBy: string[] };

function People({ people, relations, me }: { people: Person[]; relations: Relations; me: string }) {
  return (
    <ul>
      {people.map((person) => {
        const followsYou = relations.followedBy.includes(person.username);
        const following = relations.following.includes(person.username);
        return (
          <PersonRow
            key={person.username}
            person={person}
            relation={relationOf(following, followsYou)}
          >
            {person.username === me ? (
              <span className="chip">You</span>
            ) : (
              <FollowButton
                username={person.username}
                name={person.name}
                initiallyFollowing={following}
                followsYou={followsYou}
              />
            )}
          </PersonRow>
        );
      })}
    </ul>
  );
}

/** People whose name or username contains the text. */
async function Found({ query, me }: { query: string; me: string }) {
  const queryClient = getQueryClient();
  const people = await queryClient.fetchQuery(trpc.profiles.search.queryOptions({ query }));
  if (people.length === 0) {
    return (
      <div className="empty section--tight">
        <p>No results for “{query}”</p>
      </div>
    );
  }
  const relations = await queryClient.fetchQuery(
    trpc.profiles.relations.queryOptions({ usernames: people.map((person) => person.username) }),
  );
  return (
    <section className="section--tight" aria-labelledby="people-found">
      <SectionHead id="people-found" title="People" />
      <People people={people} relations={relations} me={me} />
    </section>
  );
}

type CircleProps = { side: Side; all: boolean; me: string; before: string | undefined };

/**
 * The viewer's own circle. What it is up to is one thing, and who is in it another, so they sit
 * side by side: the activity, and beside it friends, following, and followers under one set of
 * tabs, then who might join.
 */
async function Circle({ side, all, me, before }: CircleProps) {
  const queryClient = getQueryClient();
  // Read by the activity itself; started here so it does not wait for the lists of people.
  void queryClient.prefetchQuery(trpc.feed.following.queryOptions({ before }));
  const [following, followers, suggestions] = await Promise.all([
    queryClient.fetchQuery(trpc.follows.mine.queryOptions()),
    queryClient.fetchQuery(trpc.follows.followers.queryOptions({ username: me })),
    queryClient.fetchQuery(trpc.follows.suggestions.queryOptions()),
  ]);
  const lists: Record<Side, Person[]> = {
    friends: following.filter((person) => person.followsYou),
    following,
    followers: followers.people,
  };
  const relations: Relations = {
    following: following.map((person) => person.username),
    followedBy: [
      ...followers.people.map((person) => person.username),
      ...suggestions.filter((person) => person.followsYou).map((person) => person.username),
    ],
  };

  return (
    <div className="feed feed--people section--tight">
      {/* The heading has a row to itself, so the side panel starts level with the activity. */}
      <SectionHead id="people-activity" title="Activity" />
      <section aria-labelledby="people-activity">
        <Activity before={before} />
      </section>
      <aside className="flex flex-col gap-4.5">
        <section className="panel" aria-label={SIDE_LABELS[side]}>
          <LinkTabs
            label="Your people"
            className="mb-2"
            choices={SIDES.map((option) => ({
              href: sidePath(option),
              label: SIDE_LABELS[option],
              count: lists[option].length,
              current: option === side,
            }))}
          />
          {lists[side].length === 0 ? (
            <p className="dim py-3">{EMPTY[side]}</p>
          ) : (
            <People
              people={all ? lists[side] : lists[side].slice(0, PEOPLE_SHOWN)}
              relations={relations}
              me={me}
            />
          )}
          {!all && lists[side].length > PEOPLE_SHOWN && (
            <ShowMore
              href={`/people?show=${side}&all=1`}
              of={{ shown: PEOPLE_SHOWN, total: lists[side].length }}
            />
          )}
        </section>
        {suggestions.length > 0 && (
          <section className="panel" aria-labelledby="people-suggested">
            <div className="panel__head">
              <h2 className="panel__title" id="people-suggested">
                People you may know
              </h2>
            </div>
            <People people={suggestions} relations={relations} me={me} />
          </section>
        )}
      </aside>
    </div>
  );
}

/**
 * Everything about other people in one place: what the ones the viewer follows are up to, a search
 * by name or username, and the viewer's friends, who they follow, and who follows them. Titles are
 * searched elsewhere.
 */
export default async function PeoplePage({ searchParams }: PageProps<"/people">) {
  const { q, show, all, before: marker } = await searchParams;
  const query = queryOf(q);
  const side = SIDES.find((option) => option === show) ?? "friends";
  const before = markerOf(marker);
  await requireSession(
    query
      ? `/people?q=${encodeURIComponent(query)}`
      : before
        ? `/people?before=${encodeURIComponent(before)}`
        : sidePath(side),
  );
  const { username } = await getQueryClient().fetchQuery(trpc.profiles.me.queryOptions());
  const me = username ?? "";

  return (
    <div className="page">
      <PageHeader title="People" />
      <SearchField initialQuery={query} people />
      <Suspense key={query || side} fallback={query ? undefined : <PeopleBones />}>
        {query ? (
          <Found query={query} me={me} />
        ) : (
          <Circle side={side} all={all === "1"} me={me} before={before} />
        )}
      </Suspense>
    </div>
  );
}
