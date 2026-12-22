import type { Metadata } from "next";
import { Suspense } from "react";
import { KindChoice } from "@/components/find/kind-choice";
import { SearchField } from "@/components/find/search-field";
import { Activity } from "@/components/people/activity";
import { UserCard } from "@/components/people/user-card";
import { PeopleBones } from "@/components/states/page-skeletons";
import { LinkTabs } from "@/components/ui/link-tabs";
import { PageHeader } from "@/components/ui/page-header";
import { SectionHead } from "@/components/ui/section-head";
import { ShowMore } from "@/components/ui/show-more";
import { pluralize } from "@/lib/format";
import { requireSession } from "@/lib/session";
import { getQueryClient, trpc } from "@/trpc/server";

export const metadata: Metadata = { title: "People" };

const TABS = ["activity", "friends", "following", "followers", "discover"] as const;
type Tab = (typeof TABS)[number];
const TAB_LABELS: Record<Tab, string> = {
  activity: "Activity",
  friends: "Friends",
  following: "Following",
  followers: "Followers",
  discover: "Discover",
};

const PEOPLE_SHOWN = 24;
const EMPTY: Record<Exclude<Tab, "activity">, string> = {
  friends: "No friends yet",
  following: "Not following anyone yet",
  followers: "No followers yet",
  discover: "Nobody to suggest yet",
};

const MARKER = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{6}\|(library|review|list)\|[0-9a-f-]{36}$/;
const markerOf = (value: string | string[] | undefined) =>
  typeof value === "string" && MARKER.test(value) ? value : undefined;
const queryOf = (q: string | string[] | undefined) =>
  (typeof q === "string" ? q : "").trim().slice(0, 50);
const tabPath = (tab: Tab) => (tab === "activity" ? "/people" : `/people?show=${tab}`);

type Person = { username: string; name: string | null; picture?: string | null };
type Relations = { following: string[]; followedBy: string[] };

function People({ people, relations, me }: { people: Person[]; relations: Relations; me: string }) {
  return (
    <ul className="people-grid">
      {people.map((person) => (
        <UserCard
          key={person.username}
          person={person}
          following={relations.following.includes(person.username)}
          followsYou={relations.followedBy.includes(person.username)}
          isMe={person.username === me}
        />
      ))}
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

function suggestionNote(person: {
  username: string;
  sharedCount: number;
  followsYou: boolean;
  ratingCount: number;
}) {
  if (person.sharedCount > 0) return pluralize(person.sharedCount, "shared title");
  if (person.followsYou) return "Follows you";
  if (person.ratingCount > 0) return pluralize(person.ratingCount, "rating");
  return undefined;
}

type CircleProps = { tab: Tab; all: boolean; me: string; before: string | undefined };

async function Circle({ tab, all, me, before }: CircleProps) {
  const queryClient = getQueryClient();
  if (tab === "activity")
    void queryClient.prefetchQuery(trpc.feed.following.queryOptions({ before }));
  const [following, followers, suggestions] = await Promise.all([
    queryClient.fetchQuery(trpc.follows.mine.queryOptions()),
    queryClient.fetchQuery(trpc.follows.followers.queryOptions({ username: me })),
    queryClient.fetchQuery(trpc.follows.suggestions.queryOptions()),
  ]);
  const lists = {
    friends: following.filter((person) => person.followsYou),
    following,
    followers: followers.people,
  } satisfies Record<string, Person[]>;
  const relations: Relations = {
    following: following.map((person) => person.username),
    followedBy: followers.people.map((person) => person.username),
  };
  const counts: Partial<Record<Tab, number>> = {
    friends: lists.friends.length,
    following: lists.following.length,
    followers: lists.followers.length,
  };

  return (
    <>
      <LinkTabs
        label="Users you know"
        className="section--tight"
        choices={TABS.map((option) => ({
          href: tabPath(option),
          label: TAB_LABELS[option],
          count: counts[option],
          current: option === tab,
        }))}
      />
      {tab === "activity" ? (
        <section className="people-activity section--tight" aria-label={TAB_LABELS.activity}>
          <Activity before={before} />
        </section>
      ) : tab === "discover" ? (
        <section className="section--tight" aria-label={TAB_LABELS.discover}>
          {suggestions.length === 0 ? (
            <p className="dim">{EMPTY.discover}</p>
          ) : (
            <ul className="people-grid">
              {suggestions.map((person) => (
                <UserCard
                  key={person.username}
                  person={person}
                  note={suggestionNote(person)}
                  following={false}
                  followsYou={person.followsYou}
                />
              ))}
            </ul>
          )}
        </section>
      ) : (
        <section className="section--tight" aria-label={TAB_LABELS[tab]}>
          {lists[tab].length === 0 ? (
            <p className="dim">{EMPTY[tab]}</p>
          ) : (
            <People
              people={all ? lists[tab] : lists[tab].slice(0, PEOPLE_SHOWN)}
              relations={relations}
              me={me}
            />
          )}
          {!all && lists[tab].length > PEOPLE_SHOWN && (
            <ShowMore href={`/people?show=${tab}&all=1`} />
          )}
        </section>
      )}
    </>
  );
}

export default async function PeoplePage({ searchParams }: PageProps<"/people">) {
  const { q, show, all, before: marker } = await searchParams;
  const query = queryOf(q);
  const tab = TABS.find((option) => option === show) ?? "activity";
  const before = markerOf(marker);
  await requireSession(
    query
      ? `/people?q=${encodeURIComponent(query)}`
      : before
        ? `/people?before=${encodeURIComponent(before)}`
        : tabPath(tab),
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
        key={query || `${tab}/${before ?? ""}`}
        fallback={query ? undefined : <PeopleBones />}
      >
        {query ? (
          <Found query={query} me={me} />
        ) : (
          <Circle tab={tab} all={all === "1"} me={me} before={before} />
        )}
      </Suspense>
    </div>
  );
}
