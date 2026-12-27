import { cn } from "cn";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { SearchBox } from "@/components/find/search-box";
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

type KnownTab = Exclude<Tab, "activity" | "discover">;

const PEOPLE_STEP = 24;
const MOST_SHOWN = 3000;
const PEOPLE_ASKED = 200;
const EMPTY: Record<Exclude<Tab, "activity">, string> = {
  friends: "No friends yet",
  following: "Not following anyone yet",
  followers: "No followers yet",
  discover: "Nobody to suggest yet",
};

const MARKER = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{6}\|(library|review|list)\|[0-9a-f-]{36}$/;
const markerOf = (value: string | string[] | undefined) =>
  typeof value === "string" && MARKER.test(value) ? value : undefined;
const shownOf = (value: string | string[] | undefined) =>
  Math.min(MOST_SHOWN, Math.max(PEOPLE_STEP, Math.floor(Number(value)) || PEOPLE_STEP));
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

async function peopleOn(tab: KnownTab, me: string, limit: number) {
  const queryClient = getQueryClient();
  if (tab !== "followers") {
    const people = await queryClient.fetchQuery(
      trpc.follows.mine.queryOptions({ limit, friends: tab === "friends" }),
    );
    return {
      people,
      relations: {
        following: people.map((person) => person.username),
        followedBy: people.filter((person) => person.followsYou).map((person) => person.username),
      },
    };
  }
  const { people } = await queryClient.fetchQuery(
    trpc.follows.followers.queryOptions({ username: me, limit }),
  );
  const usernames = people.map((person) => person.username);
  const asked = [];
  for (let start = 0; start < usernames.length; start += PEOPLE_ASKED) {
    asked.push(
      queryClient.fetchQuery(
        trpc.profiles.relations.queryOptions({
          usernames: usernames.slice(start, start + PEOPLE_ASKED),
        }),
      ),
    );
  }
  const relations = await Promise.all(asked);
  return {
    people,
    relations: {
      following: relations.flatMap((each) => each.following),
      followedBy: usernames,
    },
  };
}

type KnownProps = { tab: KnownTab; me: string; shown: number };

async function Known({ tab, me, shown }: KnownProps) {
  const { people, relations } = await peopleOn(tab, me, shown + 1);
  if (people.length === 0) return <Nobody tab={tab} />;
  return (
    <>
      <People people={people.slice(0, shown)} relations={relations} me={me} />
      {people.length > shown && shown < MOST_SHOWN && (
        <ShowMore href={`/people?show=${tab}&shown=${shown + PEOPLE_STEP}`} />
      )}
    </>
  );
}

async function Suggested() {
  const suggestions = await getQueryClient().fetchQuery(trpc.follows.suggestions.queryOptions());
  if (suggestions.length === 0) return <Nobody tab="discover" />;
  return (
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
  );
}

function Nobody({ tab }: { tab: Exclude<Tab, "activity"> }) {
  return (
    <div className="empty">
      <p>{EMPTY[tab]}</p>
      {(tab === "friends" || tab === "following") && (
        <Link className="btn btn--soft btn--sm" href={tabPath("discover")}>
          Find users to follow
        </Link>
      )}
    </div>
  );
}

type CircleProps = { tab: Tab; me: string; shown: number; before: string | undefined };

async function Circle({ tab, me, shown, before }: CircleProps) {
  const queryClient = getQueryClient();
  if (tab === "activity")
    void queryClient.prefetchQuery(trpc.feed.following.queryOptions({ before }));
  const counts: Partial<Record<Tab, number>> = await queryClient.fetchQuery(
    trpc.follows.counts.queryOptions(),
  );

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
      <section
        className={cn("section--tight", tab === "activity" && "people-activity")}
        aria-label={TAB_LABELS[tab]}
      >
        {tab === "activity" ? (
          <Activity before={before} />
        ) : tab === "discover" ? (
          <Suggested />
        ) : (
          <Known tab={tab} me={me} shown={shown} />
        )}
      </section>
    </>
  );
}

export default async function PeoplePage({ searchParams }: PageProps<"/people">) {
  const { q, show, shown, before: marker } = await searchParams;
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
      <PageHeader title="People" lede="Friends, activity, and users with similar taste" />
      <SearchBox initialQuery={query} kind="users" />
      <Suspense
        key={query || `${tab}/${before ?? ""}`}
        fallback={query ? undefined : <PeopleBones />}
      >
        {query ? (
          <Found query={query} me={me} />
        ) : (
          <Circle tab={tab} me={me} shown={shownOf(shown)} before={before} />
        )}
      </Suspense>
    </div>
  );
}
