import { db } from "@yousiverse/db";
import { episodes, media, seasons, users } from "@yousiverse/db/schema";
import { beforeEach, describe, expect, it } from "vitest";
import { exportOf } from "../src/export";
import { signedInAs } from "./helpers";

async function addShow(title: string, providerId: string, airDates: string[]) {
  const [show] = await db
    .insert(media)
    .values({ type: "tv", title, provider: "tmdb", providerId })
    .returning({ id: media.id });
  if (!show) throw new Error("The show was not created.");
  const added = await db
    .insert(seasons)
    .values(
      airDates.map((_, index) => ({
        mediaId: show.id,
        seasonNumber: index + 1,
        name: `Season ${index + 1}`,
      })),
    )
    .returning({ id: seasons.id });
  await db.insert(episodes).values(
    added.map(({ id }, index) => ({
      seasonId: id,
      episodeNumber: 1,
      name: "One",
      airDate: airDates[index],
    })),
  );
  return { mediaId: show.id, seasonIds: added.map(({ id }) => id) as [string, string, string] };
}

describe("ranking seasons", () => {
  let show: Awaited<ReturnType<typeof addShow>>;
  let ada: Awaited<ReturnType<typeof signedInAs>>;

  beforeEach(async () => {
    await db.delete(users);
    await db.delete(media);
    show = await addShow("Survivor", "14658", ["2000-05-31", "2001-01-28", "2099-01-01"]);
    ada = await signedInAs("Ada");
  });

  it("keeps a person's order, replaces it, and clears it", async () => {
    const { mediaId, seasonIds } = show;
    const [first, second] = seasonIds;
    expect(await ada.caller.ratings.seasonRanking({ mediaId })).toEqual([]);

    await ada.caller.ratings.rankSeasons({ mediaId, seasonIds: [second, first] });
    expect(await ada.caller.ratings.seasonRanking({ mediaId })).toEqual([second, first]);
    await ada.caller.ratings.rankSeasons({ mediaId, seasonIds: [first, second] });
    expect(await ada.caller.ratings.seasonRanking({ mediaId })).toEqual([first, second]);
    await ada.caller.ratings.rankSeasons({ mediaId, seasonIds: [] });
    expect(await ada.caller.ratings.seasonRanking({ mediaId })).toEqual([]);
  });

  it("comes with a person's data when they download it", async () => {
    const [first, second] = show.seasonIds;
    await ada.caller.ratings.rankSeasons({ mediaId: show.mediaId, seasonIds: [second, first] });
    expect((await exportOf(db, ada.user.id)).seasonRankings).toMatchObject([
      { title: "Survivor", season: 2, place: 1 },
      { title: "Survivor", season: 1, place: 2 },
    ]);
  });

  it("is each person's own, and leaves other shows alone", async () => {
    const other = await addShow("Black Mirror", "42009", ["2011-12-04", "2013-02-11"]);
    const grace = await signedInAs("Grace");
    const [first, second] = show.seasonIds;
    await ada.caller.ratings.rankSeasons({
      mediaId: show.mediaId,
      seasonIds: [second, first],
    });
    await ada.caller.ratings.rankSeasons({ mediaId: other.mediaId, seasonIds: other.seasonIds });

    expect(await grace.caller.ratings.seasonRanking({ mediaId: show.mediaId })).toEqual([]);
    await ada.caller.ratings.rankSeasons({ mediaId: other.mediaId, seasonIds: [] });
    expect(await ada.caller.ratings.seasonRanking({ mediaId: show.mediaId })).toEqual([
      second,
      first,
    ]);
  });

  it("refuses a season that has not aired, or belongs to another show", async () => {
    const other = await addShow("Black Mirror", "42009", ["2011-12-04"]);
    const [first, , unaired] = show.seasonIds;
    for (const odd of [unaired, other.seasonIds[0]]) {
      await expect(
        ada.caller.ratings.rankSeasons({ mediaId: show.mediaId, seasonIds: [first, odd] }),
      ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    }
    expect(await ada.caller.ratings.seasonRanking({ mediaId: show.mediaId })).toEqual([]);
  });
});
