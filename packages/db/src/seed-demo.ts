import { isNotNull, like } from "drizzle-orm";
import { db } from "./index";
import {
  clubMembers,
  clubPicks,
  clubReplies,
  clubs,
  clubThreads,
  follows,
  type LibraryStatus,
  libraryEntries,
  listItems,
  lists,
  type MediaType,
  media,
  profiles,
  ratings,
  reviews,
  users,
} from "./schema";

// A small made-up world for looking at the app with: six people who follow each other, with
// libraries, ratings, reviews, lists, and two clubs, over the titles already in the catalog
// (run `db:seed` first). Safe to run again: the demo people are removed and made afresh.
// Sign in as one of them with their address, e.g. ada@demo.test; the link is printed by `bun dev`.

if (process.env.NODE_ENV === "production" || process.env.VERCEL) {
  throw new Error("The demo seed is for a developer's own database only.");
}

const PEOPLE = [
  "Ada Okafor",
  "Grace Lindqvist",
  "Linus Park",
  "Mira Castellanos",
  "Tomas Reyes",
  "Yuki Tanaka",
];
const DEMO_ID = "demo-";
const DAY_MS = 24 * 60 * 60 * 1000;

/** The same "random" numbers on every run, so the demo world looks the same each time. */
function makeRandom(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1_664_525 + 1_013_904_223) % 4_294_967_296;
    return state / 4_294_967_296;
  };
}
const random = makeRandom(7);
const pick = <Item>(items: readonly Item[]): Item =>
  items[Math.floor(random() * items.length)] as Item;
const daysAgo = (days: number) => new Date(Date.now() - days * DAY_MS);

const REVIEWS = [
  "Better than I remembered, and I remembered it fondly.",
  "The middle drags, but the last hour earns all of it.",
  "I have not stopped thinking about the ending.",
  "Beautiful to look at. I wanted more from the people in it.",
  "Exactly what it says it is, done very well.",
  "Went in with no expectations and stayed up far too late.",
];

const titles = await db
  .select({ id: media.id, type: media.type, title: media.title })
  .from(media)
  .where(isNotNull(media.providerId));
if (titles.length < 12) {
  throw new Error("The catalog is nearly empty. Run `bun run db:seed` first.");
}
const ofType = (types: MediaType[]) => titles.filter((title) => types.includes(title.type));

await db.delete(users).where(like(users.id, `${DEMO_ID}%`));

const people = PEOPLE.map((name) => {
  const first = (name.split(" ")[0] ?? name).toLowerCase();
  return { id: `${DEMO_ID}${first}`, name, username: first, email: `${first}@demo.test` };
});
await db
  .insert(users)
  .values(people.map(({ id, name, email }) => ({ id, name, email, emailVerified: true })));
// Some keep their initials and some chose one of the app's drawings, so both kinds of picture show.
const DEMO_DRAWINGS = ["astronaut", null, "detective", "witch", null, "robot"];
await db.insert(profiles).values(
  people.map(({ id, username }, index) => {
    const drawing = DEMO_DRAWINGS[index % DEMO_DRAWINGS.length] ?? null;
    return drawing
      ? { userId: id, username, pictureKind: "drawn" as const, pictureDrawing: drawing }
      : { userId: id, username };
  }),
);

// Everyone follows the next two people round the table, so some pairs are friends and some are not.
await db.insert(follows).values(
  people.flatMap((person, index) =>
    [1, 2, 5].map((step) => ({
      followerId: person.id,
      followedId: (people[(index + step) % people.length] as (typeof people)[number]).id,
    })),
  ),
);

const STATUSES: LibraryStatus[] = [
  "finished",
  "finished",
  "finished",
  "want",
  "want",
  "in_progress",
  "dropped",
];
for (const person of people) {
  const theirs = titles.filter(() => random() < 0.6);
  const entries = theirs.map((title) => ({
    userId: person.id,
    mediaId: title.id,
    status: pick(STATUSES),
    updatedAt: daysAgo(Math.floor(random() * 60)),
  }));
  await db.insert(libraryEntries).values(entries);

  const finished = entries.filter((entry) => entry.status === "finished");
  await db.insert(ratings).values(
    finished.map((entry) => ({
      userId: person.id,
      mediaId: entry.mediaId,
      // Quarter points, mostly between 6 and 10.
      value: 24 + Math.floor(random() * 17),
    })),
  );
  await db.insert(reviews).values(
    finished.slice(0, 3).map((entry) => ({
      userId: person.id,
      mediaId: entry.mediaId,
      body: pick(REVIEWS),
      createdAt: entry.updatedAt,
    })),
  );
}

const LISTS = [
  { owner: 0, name: "Comfort rewatches", description: "For a bad week.", types: ["movie", "tv"] },
  { owner: 1, name: "Games that respect your time", description: null, types: ["game"] },
  { owner: 3, name: "Read before the adaptation", description: "Books first.", types: ["book"] },
] satisfies { owner: number; name: string; description: string | null; types: MediaType[] }[];
for (const { owner, types, ...details } of LISTS) {
  const [list] = await db
    .insert(lists)
    .values({ userId: (people[owner] as (typeof people)[number]).id, ...details })
    .returning({ id: lists.id });
  if (!list) throw new Error("A demo list was not created.");
  await db.insert(listItems).values(
    ofType(types)
      .slice(0, 6)
      .map((title) => ({ listId: list.id, mediaId: title.id })),
  );
}

const CLUBS = [
  { owner: 2, name: "Thursday Night Screen Club", types: ["movie", "tv"], access: "public" },
  { owner: 4, name: "Slow Readers", types: ["book"], access: "invite_only" },
] satisfies { owner: number; name: string; types: MediaType[]; access: "public" | "invite_only" }[];
for (const [clubIndex, { owner, name, types, access }] of CLUBS.entries()) {
  const members = people.filter((_, index) => (index + clubIndex) % 2 === 0 || index === owner);
  const ownerId = (people[owner] as (typeof people)[number]).id;
  const [club] = await db
    .insert(clubs)
    .values({ ownerId, name, access, mediaTypes: types, inviteCode: `demo-invite-${clubIndex}` })
    .returning({ id: clubs.id });
  if (!club) throw new Error("A demo club was not created.");
  await db.insert(clubMembers).values(members.map(({ id }) => ({ clubId: club.id, userId: id })));
  const picks = ofType(types).slice(0, 4);
  await db
    .insert(clubPicks)
    .values(picks.map((title) => ({ clubId: club.id, mediaId: title.id, addedBy: ownerId })));
  const [thread] = await db
    .insert(clubThreads)
    .values({
      clubId: club.id,
      authorId: ownerId,
      title: `What did everyone make of ${picks[0]?.title ?? "this month's pick"}?`,
      body: "No spoilers past the halfway point, please.",
    })
    .returning({ id: clubThreads.id });
  if (!thread) throw new Error("A demo discussion was not created.");
  await db.insert(clubReplies).values(
    members.slice(0, 3).map((member, index) => ({
      threadId: thread.id,
      authorId: member.id,
      body: pick(REVIEWS),
      createdAt: daysAgo(3 - index),
    })),
  );
}

console.info(
  `Made ${people.length} demo people over ${titles.length} titles. Sign in as one with ${people[0]?.email}.`,
);
await db.$client.end();
