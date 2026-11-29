import type { Metadata } from "next";
import { Suspense } from "react";
import { SearchField } from "@/components/find/search-field";
import { FollowButton } from "@/components/follow-button";
import { PersonRow } from "@/components/people/person-row";
import { LinkTabs } from "@/components/ui/link-tabs";
import { PageHeader } from "@/components/ui/page-header";
import { SectionHead } from "@/components/ui/section-head";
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
const EMPTY: Record<Side, string> = {
  friends: "No friends yet. Two people who follow each other are friends.",
  following: "You are not following anyone yet.",
  followers: "Nobody follows you yet.",
};

const queryOf = (q: string | string[] | undefined) =>
  (typeof q === "string" ? q : "").trim().slice(0, 50);
const sidePath = (side: Side) => (side === "friends" ? "/people" : `/people?show=${side}`);

type Person = { username: string; name: string };
type Relations = { following: string[]; followedBy: string[] };

function People({ people, relations, me }: { people: Person[]; relations: Relations; me: string }) {
  return (
    <ul style={{ maxWidth: 640 }}>
      {people.map((person) => {
        const followsYou = relations.followedBy.includes(person.username);
        const following = relations.following.includes(person.username);
        return (
          <PersonRow
            key={person.username}
            person={person}
            note={
              following && followsYou
                ? `@${person.username} · Friends`
                : followsYou
                  ? `@${person.username} · Follows you`
                  : undefined
            }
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
      <div className="empty" style={{ marginTop: 28 }}>
        Nobody matches “{query}”. Check the spelling, or try their username.
      </div>
    );
  }
  const relations = await queryClient.fetchQuery(
    trpc.profiles.relations.queryOptions({ usernames: people.map((person) => person.username) }),
  );
  return (
    <section style={{ marginTop: 28 }} aria-labelledby="people-found">
      <SectionHead id="people-found" title="People" />
      <People people={people} relations={relations} me={me} />
    </section>
  );
}

/** The viewer's own circle: friends, who they follow, who follows them, and who they might. */
async function Circle({ side, me }: { side: Side; me: string }) {
  const queryClient = getQueryClient();
  const [following, followers, suggestions] = await Promise.all([
    queryClient.fetchQuery(trpc.follows.mine.queryOptions()),
    queryClient.fetchQuery(trpc.follows.followers.queryOptions({ username: me })),
    queryClient.fetchQuery(trpc.follows.suggestions.queryOptions()),
  ]);
  const followed = new Set(following.map((person) => person.username));
  const lists: Record<Side, Person[]> = {
    friends: following.filter((person) => person.followsYou),
    following,
    followers: followers.people,
  };
  const relations: Relations = {
    following: [...followed],
    followedBy: [
      ...followers.people.map((person) => person.username),
      ...suggestions.filter((person) => person.followsYou).map((person) => person.username),
    ],
  };

  return (
    <>
      <div style={{ marginTop: 24 }}>
        <LinkTabs
          label="Your people"
          choices={SIDES.map((option) => ({
            href: sidePath(option),
            label: SIDE_LABELS[option],
            count: lists[option].length,
            current: option === side,
          }))}
        />
      </div>
      <section aria-label={SIDE_LABELS[side]} style={{ marginTop: 22 }}>
        {lists[side].length === 0 ? (
          <div className="empty">
            <p>{EMPTY[side]}</p>
            <p className="hint mt-2">Search above for someone by their name or username.</p>
          </div>
        ) : (
          <People people={lists[side]} relations={relations} me={me} />
        )}
      </section>
      {suggestions.length > 0 && (
        <section className="section" aria-labelledby="people-suggested">
          <SectionHead
            id="people-suggested"
            title="People you may know"
            sub="They follow you, or people you follow follow them."
          />
          <People people={suggestions} relations={relations} me={me} />
        </section>
      )}
    </>
  );
}

/**
 * Where people are found and kept track of: a search by name or username, and the viewer's
 * friends, the people they follow, and the people who follow them. Titles are searched elsewhere.
 */
export default async function PeoplePage({ searchParams }: PageProps<"/people">) {
  const { q, show } = await searchParams;
  const query = queryOf(q);
  const side = SIDES.find((option) => option === show) ?? "friends";
  await requireSession(query ? `/people?q=${encodeURIComponent(query)}` : sidePath(side));
  const { username } = await getQueryClient().fetchQuery(trpc.profiles.me.queryOptions());
  const me = username ?? "";

  return (
    <div className="page">
      <PageHeader
        title="People"
        lede="Follow anyone, with no approval. Two people who follow each other are friends."
      />
      <SearchField initialQuery={query} people />
      <Suspense key={query || side}>
        {query ? <Found query={query} me={me} /> : <Circle side={side} me={me} />}
      </Suspense>
    </div>
  );
}
