import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { KindChoice } from "@/components/find/kind-choice";
import { SearchField } from "@/components/find/search-field";
import { FollowButton } from "@/components/follow-button";
import { Activity } from "@/components/people/activity";
import { PersonRow, relationOf } from "@/components/people/person-row";
import { PeopleBones } from "@/components/states/page-skeletons";
import { Avatar } from "@/components/ui/avatar";
import { LinkTabs } from "@/components/ui/link-tabs";
import { PageHeader } from "@/components/ui/page-header";
import { SectionHead } from "@/components/ui/section-head";
import { ShowMore } from "@/components/ui/show-more";
import { pluralize } from "@/lib/format";
import { profilePath } from "@/lib/profile";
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

const PEOPLE_SHOWN = 8;
const EMPTY: Record<Side, string> = {
  friends: "No friends yet",
  following: "Not following anyone yet",
  followers: "No followers yet",
};

const MARKER = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{6}\|(library|review|list)\|[0-9a-f-]{36}$/;
const markerOf = (value: string | string[] | undefined) =>
  typeof value === "string" && MARKER.test(value) ? value : undefined;
const queryOf = (q: string | string[] | undefined) =>
  (typeof q === "string" ? q : "").trim().slice(0, 50);
const sidePath = (side: Side) => (side === "friends" ? "/people" : `/people?show=${side}`);

type Person = { username: string; name: string | null; picture?: string | null };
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
            person={{ ...person, name: person.name ?? person.username }}
            relation={relationOf(following, followsYou)}
          >
            {person.username === me ? (
              <span className="chip">You</span>
            ) : (
              <FollowButton
                username={person.username}
                name={person.name ?? person.username}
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
      <SectionHead id="people-found" title="Users" />
      <People people={people} relations={relations} me={me} />
    </section>
  );
}

type CircleProps = { side: Side; all: boolean; me: string; before: string | undefined };

async function Circle({ side, all, me, before }: CircleProps) {
  const queryClient = getQueryClient();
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
    <>
      {suggestions.length > 0 && (
        <section className="section--tight" aria-labelledby="discover-people-h">
          <SectionHead id="discover-people-h" title="Discover people" />
          <div className="people-grid">
            {suggestions.slice(0, 6).map((person) => {
              const label =
                person.sharedCount > 0
                  ? `${pluralize(person.sharedCount, "shared title")}`
                  : person.followsYou
                    ? "Follows you"
                    : person.ratingCount > 0
                      ? `${pluralize(person.ratingCount, "rating")}`
                      : `@${person.username}`;
              return (
                <div key={person.username} className="people-card">
                  <Avatar
                    username={person.username}
                    name={person.name}
                    picture={person.picture}
                    size={52}
                    linked
                  />
                  <div className="min-w-0 flex-1">
                    <Link href={profilePath(person.username)} className="row__title block truncate">
                      {person.name ?? person.username}
                    </Link>
                    <div className="row__sub truncate">@{person.username}</div>
                    <div className="hint mt-1">{label}</div>
                  </div>
                  <FollowButton
                    username={person.username}
                    name={person.name ?? person.username}
                    initiallyFollowing={false}
                    followsYou={person.followsYou}
                  />
                </div>
              );
            })}
          </div>
        </section>
      )}

      <div className="feed feed--people section">
        <div className="home-panel">
          <SectionHead id="people-activity" title="Activity" />
          <section aria-labelledby="people-activity">
            <Activity before={before} />
          </section>
        </div>
        <aside className="flex flex-col gap-4.5">
          <section className="panel" aria-label={SIDE_LABELS[side]}>
            <LinkTabs
              label="Users you know"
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
              <ShowMore href={`/people?show=${side}&all=1`} />
            )}
          </section>
        </aside>
      </div>
    </>
  );
}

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
      <PageHeader title="People" lede="Friends, activity, and members with similar taste" />
      <SearchField initialQuery={query} people />
      {query && (
        <div className="mt-5">
          <KindChoice query={query} current="users" />
        </div>
      )}
      <Suspense
        key={query || `${side}/${before ?? ""}`}
        fallback={query ? undefined : <PeopleBones />}
      >
        {query ? (
          <Found query={query} me={me} />
        ) : (
          <Circle side={side} all={all === "1"} me={me} before={before} />
        )}
      </Suspense>
    </div>
  );
}
