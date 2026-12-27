import { db } from "@yousiverse/db";
import {
  alerts,
  blocks,
  clubInvites,
  clubMembers,
  clubPicks,
  clubReplies,
  clubs,
  clubThreads,
  creators,
  discoverTitles,
  episodes,
  episodeWatches,
  follows,
  hiddenSuggestions,
  libraryEntries,
  linkSuggestions,
  listItems,
  lists,
  type MediaType,
  media,
  mediaCredits,
  mediaLinks,
  profiles,
  ratings,
  reactions,
  reports,
  reviewReplies,
  reviews,
  seasonRatings,
  seasons,
  streamingServices,
  titleRecommendations,
  userSubscriptions,
  users,
} from "@yousiverse/db/schema";
import { and, asc, count, desc, eq, gt, inArray, isNotNull, isNull, like, lte } from "drizzle-orm";
import { usToday } from "../src/calendar/dates";
import { ensureImported, PROVIDER_FOR } from "../src/catalog/import";
import { ensureCreator, kindOf } from "../src/creators/store";
import { toTheirWriting } from "../src/reactions";

if (process.env.NODE_ENV === "production" || process.env.VERCEL) {
  throw new Error("Demo data is for a developer's own database only.");
}
const username = process.argv[2];
if (!username) throw new Error("Name the account: bun run demo-account <username>");

const DAY_MS = 24 * 60 * 60 * 1000;
const daysAgo = (days: number) => new Date(Date.now() - days * DAY_MS);
const MEDIA: MediaType[] = ["movie", "tv", "game", "book"];
const SCORES = [40, 38, 36, 35, 34, 32, 30, 28, 24, 18];
const scoreAt = (index: number) => SCORES[index % SCORES.length] as number;
const WORDS = [
  "I keep coming back to this one. Nothing else does what it does.",
  "A slow start, then it does not let go.",
  "Loved the first half. The ending lost me.",
  "Exactly as good as everyone said.",
  "Not for me, but I see why people love it.",
  "The best thing I finished this year.",
];
const wordsAt = (index: number) => WORDS[index % WORDS.length] as string;

const [mine] = await db
  .select({ id: profiles.userId })
  .from(profiles)
  .where(eq(profiles.username, username));
if (!mine) throw new Error(`Nobody has the username ${username}.`);
const me = mine.id;

const demo = await db
  .select({ id: users.id, username: profiles.username })
  .from(users)
  .innerJoin(profiles, eq(profiles.userId, users.id))
  .where(like(users.id, "demo-%"))
  .orderBy(asc(users.id));
const [ada, grace, linus, mira, tomas, yuki] = demo.filter((person) => person.username !== "zed");
if (!ada || !grace || !linus || !mira || !tomas || !yuki) {
  throw new Error("The demo people are missing. Run `bun run db:seed:demo` first.");
}
const friends = [ada, grace, linus, mira, tomas];

const catalog = await db
  .select({ id: media.id, type: media.type, title: media.title, providerId: media.providerId })
  .from(media)
  .where(and(isNotNull(media.syncedAt), isNotNull(media.posterUrl)))
  .orderBy(asc(media.id));
const held = new Set(
  (
    await db
      .select({ mediaId: libraryEntries.mediaId })
      .from(libraryEntries)
      .where(eq(libraryEntries.userId, me))
  ).map((entry) => entry.mediaId),
);
const withEpisodes = new Set(
  (
    await db
      .select({ mediaId: seasons.mediaId })
      .from(seasons)
      .innerJoin(episodes, eq(episodes.seasonId, seasons.id))
      .groupBy(seasons.mediaId)
  ).map((row) => row.mediaId),
);
const free = (type: MediaType) =>
  catalog.filter(
    (title) =>
      title.type === type && !held.has(title.id) && (type !== "tv" || withEpisodes.has(title.id)),
  );

await db
  .insert(follows)
  .values([
    ...friends.map(({ id }) => ({ followerId: me, followedId: id })),
    ...friends
      .slice(0, 4)
      .map(({ id }) => ({ followerId: id, followedId: me, seenAt: new Date() })),
    { followerId: tomas.id, followedId: me },
    { followerId: yuki.id, followedId: me },
  ])
  .onConflictDoNothing();

const finished: typeof catalog = [];
const wanted: typeof catalog = [];
const underWay: typeof catalog = [];
for (const type of MEDIA) {
  const titles = free(type);
  finished.push(...titles.slice(0, 8));
  wanted.push(...titles.slice(8, 13));
  underWay.push(...titles.slice(13, 15));
  const dropped = titles[15];
  if (dropped) {
    await db
      .insert(libraryEntries)
      .values({ userId: me, mediaId: dropped.id, status: "dropped" })
      .onConflictDoNothing();
  }
}
if (finished.length > 0) {
  await db
    .insert(libraryEntries)
    .values(
      finished.map(({ id }, index) => ({
        userId: me,
        mediaId: id,
        status: "finished" as const,
        finishedAt: daysAgo(index * 5),
        updatedAt: daysAgo(index * 5),
      })),
    )
    .onConflictDoNothing();
  await db
    .insert(ratings)
    .values(finished.map(({ id }, index) => ({ userId: me, mediaId: id, value: scoreAt(index) })))
    .onConflictDoNothing();
}
const waiting = [
  ...wanted.map((title) => ({ title, status: "want" as const })),
  ...underWay.map((title) => ({ title, status: "in_progress" as const })),
];
if (waiting.length > 0) {
  await db
    .insert(libraryEntries)
    .values(
      waiting.map(({ title, status }, index) => ({
        userId: me,
        mediaId: title.id,
        status,
        updatedAt: daysAgo(index),
      })),
    )
    .onConflictDoNothing();
}

const today = usToday();
const airedOf = (mediaId: string) =>
  db
    .select({
      id: episodes.id,
      seasonId: seasons.id,
      seasonNumber: seasons.seasonNumber,
      episodeNumber: episodes.episodeNumber,
    })
    .from(episodes)
    .innerJoin(seasons, eq(seasons.id, episodes.seasonId))
    .where(
      and(eq(seasons.mediaId, mediaId), gt(seasons.seasonNumber, 0), lte(episodes.airDate, today)),
    )
    .orderBy(asc(seasons.seasonNumber), asc(episodes.episodeNumber));
const watch = (episodeIds: string[]) =>
  episodeIds.length === 0
    ? null
    : db
        .insert(episodeWatches)
        .values(episodeIds.map((episodeId) => ({ userId: me, episodeId })))
        .onConflictDoNothing();
const rateSeasons = (seasonIds: string[], from: number) =>
  seasonIds.length === 0
    ? null
    : db
        .insert(seasonRatings)
        .values(
          seasonIds.map((seasonId, index) => ({
            userId: me,
            seasonId,
            value: scoreAt(from + index),
          })),
        )
        .onConflictDoNothing();

for (const [index, show] of finished.filter((title) => title.type === "tv").entries()) {
  const aired = await airedOf(show.id);
  await watch(aired.map((episode) => episode.id));
  await rateSeasons([...new Set(aired.map((episode) => episode.seasonId))], index);
}
const watching = await db
  .select({ id: media.id })
  .from(libraryEntries)
  .innerJoin(media, eq(media.id, libraryEntries.mediaId))
  .where(
    and(
      eq(libraryEntries.userId, me),
      eq(libraryEntries.status, "in_progress"),
      eq(media.type, "tv"),
    ),
  );
let reviewedEpisode: { mediaId: string; episodeId: string } | undefined;
for (const [index, show] of watching.entries()) {
  const aired = await airedOf(show.id);
  const firstSeason = aired.filter((episode) => episode.seasonNumber === aired[0]?.seasonNumber);
  const seen =
    index === 0
      ? [...firstSeason, ...aired.slice(firstSeason.length).slice(0, 3)]
      : aired.slice(0, 4);
  if (seen.length === 0) continue;
  await watch(seen.map((episode) => episode.id));
  await db
    .insert(ratings)
    .values(
      seen.map((episode, at) => ({
        userId: me,
        mediaId: show.id,
        episodeId: episode.id,
        value: scoreAt(at + index),
      })),
    )
    .onConflictDoNothing();
  if (index === 0 && firstSeason[0]) {
    await rateSeasons([firstSeason[0].seasonId], 1);
    reviewedEpisode = { mediaId: show.id, episodeId: firstSeason[0].id };
  }
}

const VISIBILITIES = ["public", "public", "friends", "public", "private"] as const;
const toReview = MEDIA.flatMap((type) =>
  finished.filter((title) => title.type === type).slice(0, 2),
);
if (toReview.length > 0) {
  await db
    .insert(reviews)
    .values(
      toReview.map(({ id }, index) => ({
        userId: me,
        mediaId: id,
        body: wordsAt(index),
        spoiler: index === 1,
        visibility: VISIBILITIES[index % VISIBILITIES.length],
        createdAt: daysAgo(index * 3),
      })),
    )
    .onConflictDoNothing();
}
if (reviewedEpisode) {
  await db
    .insert(reviews)
    .values({ userId: me, ...reviewedEpisode, body: "What a way to open a show." })
    .onConflictDoNothing();
}
const myReviews = await db
  .select({ id: reviews.id })
  .from(reviews)
  .where(and(eq(reviews.userId, me), eq(reviews.visibility, "public")))
  .orderBy(desc(reviews.createdAt))
  .limit(3);
const [{ replies } = { replies: 0 }] = await db
  .select({ replies: count() })
  .from(reviewReplies)
  .innerJoin(reviews, eq(reviews.id, reviewReplies.reviewId))
  .where(eq(reviews.userId, me));
if (replies === 0 && myReviews.length > 0) {
  await db.insert(reviewReplies).values(
    myReviews.flatMap(({ id }, index) => [
      { reviewId: id, userId: ada.id, body: "Completely agree. That last stretch is perfect." },
      ...(index === 0
        ? [
            {
              reviewId: id,
              userId: me,
              body: "Right? I did not see it coming.",
              seenAt: new Date(),
            },
            { reviewId: id, userId: mira.id, body: "You have convinced me to give it another go." },
          ]
        : []),
    ]),
  );
  const [theirs] = await db
    .select({ id: reviews.id })
    .from(reviews)
    .where(and(eq(reviews.userId, grace.id), eq(reviews.visibility, "public")))
    .limit(1);
  if (theirs) {
    await db
      .insert(reviewReplies)
      .values({ reviewId: theirs.id, userId: me, body: "Adding this to my list because of you." });
  }
}

const LISTS = [
  {
    name: "All-time favorites",
    description: "The ones I would defend.",
    visibility: "public",
    from: finished,
    types: [],
  },
  {
    name: "Weekend watchlist",
    description: null,
    visibility: "friends",
    from: wanted,
    types: ["movie", "tv"],
  },
  {
    name: "Backlog I will never finish",
    description: "Be honest.",
    visibility: "private",
    from: wanted,
    types: ["game"],
  },
] as const;
const ownLists = await db.select({ name: lists.name }).from(lists).where(eq(lists.userId, me));
for (const { from, types, ...details } of LISTS) {
  if (ownLists.some((list) => list.name === details.name)) continue;
  const items = from
    .filter((title) => types.length === 0 || (types as readonly string[]).includes(title.type))
    .slice(0, 8);
  if (items.length === 0) continue;
  const [list] = await db
    .insert(lists)
    .values({ userId: me, ...details, mediaTypes: [...types] })
    .returning({ id: lists.id });
  if (!list) throw new Error("A list was not created.");
  await db.insert(listItems).values(items.map(({ id }) => ({ listId: list.id, mediaId: id })));
}

const demoClubs = await db
  .select({ id: clubs.id, access: clubs.access, ownerId: clubs.ownerId, name: clubs.name })
  .from(clubs)
  .where(like(clubs.ownerId, "demo-%"));
for (const club of demoClubs) {
  if (club.access === "public") {
    await db.insert(clubMembers).values({ clubId: club.id, userId: me }).onConflictDoNothing();
    const title = "What should we pick next month?";
    const [asked] = await db
      .select({ id: clubThreads.id })
      .from(clubThreads)
      .where(and(eq(clubThreads.clubId, club.id), eq(clubThreads.title, title)))
      .limit(1);
    if (!asked) {
      await db.insert(clubThreads).values({
        clubId: club.id,
        authorId: club.ownerId,
        title,
        body: "Name one thing and say why. Most replies wins.",
      });
    }
  } else {
    await db
      .insert(clubInvites)
      .values({ clubId: club.id, userId: me, invitedBy: club.ownerId })
      .onConflictDoNothing();
  }
}
const CLUB_NAME = "Late Night Games and Movies";
const [ownClub] = await db
  .select({ id: clubs.id })
  .from(clubs)
  .where(and(eq(clubs.ownerId, me), eq(clubs.name, CLUB_NAME)));
const clubTitles = finished.filter((title) => title.type === "game" || title.type === "movie");
if (!ownClub && clubTitles.length > 0) {
  const [club] = await db
    .insert(clubs)
    .values({
      ownerId: me,
      name: CLUB_NAME,
      description: "One pick a month. No homework.",
      access: "public",
      mediaTypes: ["game", "movie"],
      pictureKind: "drawn",
      pictureDrawing: "arcade-squad",
      inviteCode: `demo-own-${Date.now().toString(36)}`,
    })
    .returning({ id: clubs.id });
  if (!club) throw new Error("A club was not created.");
  const members = [me, ada.id, linus.id, mira.id];
  await db.insert(clubMembers).values(members.map((userId) => ({ clubId: club.id, userId })));
  const picks = await db
    .insert(clubPicks)
    .values(clubTitles.slice(0, 5).map(({ id }) => ({ clubId: club.id, mediaId: id, addedBy: me })))
    .returning({ id: clubPicks.id, mediaId: clubPicks.mediaId });
  const current = picks[0];
  if (current) {
    await db
      .update(clubs)
      .set({ currentPickId: current.id, currentPickSetAt: new Date() })
      .where(eq(clubs.id, club.id));
    const [thread] = await db
      .insert(clubThreads)
      .values({
        clubId: club.id,
        authorId: ada.id,
        mediaId: current.mediaId,
        title: "First impressions?",
        body: "I am two hours in and already have opinions.",
      })
      .returning({ id: clubThreads.id });
    if (thread) {
      await db.insert(clubReplies).values([
        { threadId: thread.id, authorId: linus.id, body: "Better than I expected so far." },
        { threadId: thread.id, authorId: me, body: "Wait until the second half." },
        { threadId: thread.id, authorId: mira.id, body: "No spoilers, I am behind!" },
      ]);
    }
  }
}

const unheld = catalog.filter(
  (title) =>
    !held.has(title.id) &&
    ![...finished, ...wanted, ...underWay].some((mineToo) => mineToo.id === title.id),
);
const NOTES = ["You will love this.", null, "Trust me on this one."];
await db
  .insert(titleRecommendations)
  .values([
    ...[ada, grace, mira].flatMap((friend, index) => {
      const title = unheld.at(-1 - index);
      return title
        ? { fromId: friend.id, toId: me, mediaId: title.id, note: NOTES[index] ?? null }
        : [];
    }),
    ...finished.slice(0, 2).map(({ id }) => ({
      fromId: me,
      toId: linus.id,
      mediaId: id,
      note: "Made me think of you.",
    })),
  ])
  .onConflictDoNothing();

const services = await db
  .select({ id: streamingServices.id, name: streamingServices.name })
  .from(streamingServices)
  .where(and(eq(streamingServices.subscription, true), isNotNull(streamingServices.rank)))
  .orderBy(asc(streamingServices.rank))
  .limit(4);
if (services.length > 0) {
  await db
    .insert(userSubscriptions)
    .values(services.map(({ id }) => ({ userId: me, serviceId: id })))
    .onConflictDoNothing();
}
const [{ set } = { set: 0 }] = await db
  .select({ set: count() })
  .from(alerts)
  .where(eq(alerts.userId, me));
const toWatch = wanted.filter((title) => title.type === "movie" || title.type === "tv");
const toPlay = wanted.filter((title) => title.type === "game");
if (set === 0) {
  const service = services[0]?.name ?? "Netflix";
  const rows = [
    toWatch[0] && {
      mediaId: toWatch[0].id,
      kind: "streamable" as const,
      triggeredAt: new Date(),
      notifiedAt: new Date(),
      outcome: `now on ${service}`,
    },
    toWatch[1] && {
      mediaId: toWatch[1].id,
      kind: "on_my_subscriptions" as const,
      triggeredAt: daysAgo(1),
      notifiedAt: daysAgo(1),
      outcome: `now on ${service}`,
    },
    toWatch[2] && { mediaId: toWatch[2].id, kind: "on_my_subscriptions" as const },
    toPlay[0] && {
      mediaId: toPlay[0].id,
      kind: "price_at_most" as const,
      targetCents: 1999,
      triggeredAt: new Date(),
      notifiedAt: new Date(),
      outcome: "now $14.99 at Steam",
    },
    toPlay[1] && { mediaId: toPlay[1].id, kind: "price_at_most" as const, targetCents: 2499 },
  ].flatMap((row) => (row ? { userId: me, ...row } : []));
  if (rows.length > 0) await db.insert(alerts).values(rows).onConflictDoNothing();
}

const [{ hidden } = { hidden: 0 }] = await db
  .select({ hidden: count() })
  .from(hiddenSuggestions)
  .where(eq(hiddenSuggestions.userId, me));
if (hidden === 0) {
  const shelved = await db
    .select()
    .from(discoverTitles)
    .orderBy(desc(discoverTitles.position))
    .limit(3);
  if (shelved.length > 0) {
    await db
      .insert(hiddenSuggestions)
      .values(
        shelved.map(({ type, providerId, title, releaseYear, posterUrl, backdropUrl }) => ({
          userId: me,
          type,
          providerId,
          title,
          releaseYear,
          posterUrl,
          backdropUrl,
        })),
      )
      .onConflictDoNothing();
  }
}

await db
  .insert(users)
  .values({ id: "demo-zed", name: "Zed Mallory", email: "zed@demo.test", emailVerified: true })
  .onConflictDoNothing();
await db.insert(profiles).values({ userId: "demo-zed", username: "zed" }).onConflictDoNothing();
await db.insert(blocks).values({ blockerId: me, blockedId: "demo-zed" }).onConflictDoNothing();

const [{ reported } = { reported: 0 }] = await db
  .select({ reported: count() })
  .from(reports)
  .where(isNull(reports.resolvedAt));
const [reportable] = await db
  .select({ id: reviews.id, body: reviews.body })
  .from(reviews)
  .where(eq(reviews.userId, tomas.id))
  .limit(1);
if (reported === 0 && reportable) {
  await db.insert(reports).values([
    {
      reporterId: grace.id,
      subject: "review",
      aboutUserId: tomas.id,
      reviewId: reportable.id,
      quoted: reportable.body,
      reason: "Gives away the ending without a spoiler mark.",
    },
    { reporterId: yuki.id, subject: "person", aboutUserId: "demo-zed", reason: "Spam account." },
  ]);
}

const pending = await db
  .select()
  .from(linkSuggestions)
  .where(eq(linkSuggestions.state, "pending"))
  .orderBy(asc(linkSuggestions.franchise), asc(linkSuggestions.id));
let linked = 0;
for (const suggestion of pending.filter((_, index) => index % 3 !== 2)) {
  const [target] = await db
    .select({ id: media.id })
    .from(media)
    .where(
      and(
        eq(media.provider, PROVIDER_FOR[suggestion.targetType]),
        eq(media.type, suggestion.targetType),
        eq(media.providerId, suggestion.targetProviderId),
      ),
    );
  if (!target) continue;
  const [fromMediaId, toMediaId] = suggestion.reversed
    ? [target.id, suggestion.mediaId]
    : [suggestion.mediaId, target.id];
  await db
    .insert(mediaLinks)
    .values({ fromMediaId, toMediaId, kind: suggestion.kind, source: "wikidata", verifiedBy: me })
    .onConflictDoNothing();
  await db
    .update(linkSuggestions)
    .set({ state: "approved", reviewedBy: me, reviewedAt: new Date() })
    .where(eq(linkSuggestions.id, suggestion.id));
  linked++;
}

const [{ featured } = { featured: 0 }] = await db
  .select({ featured: count() })
  .from(creators)
  .where(isNotNull(creators.featuredAt));
if (featured === 0 && process.env.PROVIDER_FIXTURES !== "true") {
  const credited = (job: "director" | "author") =>
    db
      .select({ provider: creators.provider, providerId: creators.providerId })
      .from(mediaCredits)
      .innerJoin(creators, eq(creators.id, mediaCredits.creatorId))
      .where(eq(mediaCredits.job, job))
      .groupBy(creators.id)
      .orderBy(desc(count()), asc(creators.name))
      .limit(3);
  for (const { provider, providerId } of [
    ...(await credited("director")),
    ...(await credited("author")),
  ]) {
    const creatorId = await ensureCreator(db, kindOf(provider), providerId);
    await db.update(creators).set({ featuredAt: new Date() }).where(eq(creators.id, creatorId));
  }
}

const soon = await db
  .selectDistinctOn([discoverTitles.type, discoverTitles.providerId], {
    type: discoverTitles.type,
    providerId: discoverTitles.providerId,
  })
  .from(discoverTitles)
  .where(gt(discoverTitles.releaseDate, today));
let coming = 0;
if (process.env.PROVIDER_FIXTURES !== "true") {
  for (const type of MEDIA) {
    for (const title of soon.filter((each) => each.type === type).slice(0, 2)) {
      const mediaId = await ensureImported(db, title);
      await db
        .insert(libraryEntries)
        .values({ userId: me, mediaId, status: "want" })
        .onConflictDoNothing();
      coming++;
    }
  }
}

// Likes and dislikes: on what this person wrote (news to them until seen), and a few of their own.
const [ownReviews, ownReplies, ownThreads, ownPosts, othersReviews] = await Promise.all([
  db.select({ id: reviews.id }).from(reviews).where(eq(reviews.userId, me)).limit(4),
  db
    .select({ id: reviewReplies.id })
    .from(reviewReplies)
    .where(eq(reviewReplies.userId, me))
    .limit(2),
  db.select({ id: clubThreads.id }).from(clubThreads).where(eq(clubThreads.authorId, me)).limit(1),
  db.select({ id: clubReplies.id }).from(clubReplies).where(eq(clubReplies.authorId, me)).limit(2),
  db.select({ id: reviews.id }).from(reviews).where(eq(reviews.userId, ada.id)).limit(3),
]);
let [mineStarted] = ownThreads;
const [clubOfMine] = await db
  .select({ id: clubs.id })
  .from(clubs)
  .where(and(eq(clubs.ownerId, me), eq(clubs.name, CLUB_NAME)));
if (!mineStarted && clubOfMine) {
  [mineStarted] = await db
    .insert(clubThreads)
    .values({
      clubId: clubOfMine.id,
      authorId: me,
      title: "What should we pick next?",
      body: "Something short this time. Suggestions welcome.",
    })
    .returning({ id: clubThreads.id });
}
const fans = [ada, linus, mira, grace];
const reacted = [
  ...ownReviews.flatMap(({ id }, index) =>
    fans.slice(0, 3 - (index % 3)).map((fan) => ({ userId: fan.id, reviewId: id, liked: true })),
  ),
  ...ownReviews.slice(0, 1).map(({ id }) => ({ userId: tomas.id, reviewId: id, liked: false })),
  ...ownReplies.map(({ id }) => ({ userId: ada.id, reviewReplyId: id, liked: true })),
  ...(mineStarted
    ? [ada, linus].map((fan) => ({ userId: fan.id, clubThreadId: mineStarted.id, liked: true }))
    : []),
  ...ownPosts.map(({ id }) => ({ userId: mira.id, clubReplyId: id, liked: true })),
  ...othersReviews.map(({ id }, index) => ({ userId: me, reviewId: id, liked: index !== 2 })),
];
if (reacted.length > 0) await db.insert(reactions).values(reacted).onConflictDoNothing();

// Everything in the notifications is news again, so each run shows every "new" state.
const reviewsOfMine = db.select({ id: reviews.id }).from(reviews).where(eq(reviews.userId, me));
await Promise.all([
  db.update(alerts).set({ seenAt: null }).where(eq(alerts.userId, me)),
  db.update(follows).set({ seenAt: null }).where(eq(follows.followedId, me)),
  db.update(titleRecommendations).set({ seenAt: null }).where(eq(titleRecommendations.toId, me)),
  db
    .update(reviewReplies)
    .set({ seenAt: null })
    .where(inArray(reviewReplies.reviewId, reviewsOfMine)),
  db.update(reactions).set({ seenAt: null }).where(toTheirWriting(me)),
  db
    .update(profiles)
    .set({ clubPostsSeenAt: daysAgo(30) })
    .where(eq(profiles.userId, me)),
]);

console.info(
  `Filled @${username}: ${finished.length} finished, ${wanted.length} wanted, ${underWay.length} under way, ` +
    `${linked} links verified, ${coming} coming soon on the want list.`,
);
await db.$client.end();
