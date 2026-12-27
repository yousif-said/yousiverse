import { db } from "@yousiverse/db";
import { clubMembers, clubs, media, profiles, reports, users } from "@yousiverse/db/schema";
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { pictureTypeOf } from "../src/pictures";
import { anonymous, signedInAs } from "./helpers";

const stored = vi.hoisted(() => new Set<string>());
vi.mock("@vercel/blob", () => ({
  put: vi.fn(async (pathname: string) => {
    const url = `https://store.public.blob.vercel-storage.com/${pathname}`;
    stored.add(url);
    return { url, pathname };
  }),
  del: vi.fn(async (url: string) => {
    stored.delete(url);
  }),
}));

type Person = Awaited<ReturnType<typeof signedInAs>>;

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13]);
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 16]);
const WEBP = Buffer.concat([
  Buffer.from("RIFF"),
  Buffer.from([0, 0, 0, 0]),
  Buffer.from("WEBPVP8 "),
]);
const base64 = (bytes: Buffer) => bytes.toString("base64");

let ada: Person;
let grace: Person;
let mediaId: string;

const pictureOf = async (username: string) =>
  (await grace.caller.profiles.search({ query: username }))[0]?.picture;

beforeEach(async () => {
  stored.clear();
  await db.delete(users);
  await db.delete(media);
  await db.delete(reports);
  [ada, grace] = await Promise.all([signedInAs("Ada"), signedInAs("Grace")]);
  const [title] = await db
    .insert(media)
    .values({
      type: "movie",
      title: "The Matrix",
      provider: "tmdb",
      providerId: "603",
      posterUrl: "https://image.tmdb.org/t/p/w500/matrix.jpg",
    })
    .returning({ id: media.id });
  mediaId = title?.id ?? "";
});

describe("pictureTypeOf", () => {
  it("reads JPEG, PNG, and WebP from their first bytes, and nothing else", () => {
    expect(pictureTypeOf(JPEG)).toBe("image/jpeg");
    expect(pictureTypeOf(PNG)).toBe("image/png");
    expect(pictureTypeOf(WEBP)).toBe("image/webp");
    expect(pictureTypeOf(Buffer.from("GIF89a"))).toBeNull();
    expect(pictureTypeOf(Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'/>"))).toBeNull();
    expect(pictureTypeOf(Buffer.from("RIFF0000AVI "))).toBeNull();
  });
});

describe("choosing a picture", () => {
  it("starts as initials, and needs signing in to change", async () => {
    expect(await pictureOf("ada")).toBeNull();
    expect(await ada.caller.profiles.me()).toMatchObject({
      picture: null,
      pictureKind: "initials",
      canUploadPicture: true,
    });
    await expect(
      anonymous.profiles.setPicture({ kind: "drawn", drawing: "wizard" }),
    ).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });

  it("takes one of the drawings by name, and refuses any other name", async () => {
    await ada.caller.profiles.setPicture({ kind: "drawn", drawing: "wizard" });
    expect(await pictureOf("ada")).toBe("drawn:wizard");
    expect(await ada.caller.profiles.me()).toMatchObject({
      pictureKind: "drawn",
      pictureDrawing: "wizard",
    });
    await expect(
      // @ts-expect-error: not one of the drawings.
      ada.caller.profiles.setPicture({ kind: "drawn", drawing: "mickey" }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });

  it("takes the poster of a title in the person's own library only, and names the title", async () => {
    await expect(ada.caller.profiles.setPicture({ kind: "poster", mediaId })).rejects.toMatchObject(
      { code: "NOT_FOUND" },
    );
    expect(await ada.caller.profiles.posterChoices({})).toEqual([]);

    await ada.caller.library.save({ mediaId, status: "want" });
    expect(await ada.caller.profiles.posterChoices({ query: "matr" })).toMatchObject([
      { mediaId, title: "The Matrix" },
    ]);
    expect(await ada.caller.profiles.posterChoices({ query: "alien" })).toEqual([]);
    await ada.caller.profiles.setPicture({ kind: "poster", mediaId });

    expect(await pictureOf("ada")).toBe("https://image.tmdb.org/t/p/w500/matrix.jpg");
    expect(await grace.caller.profiles.get({ username: "ada" })).toMatchObject({
      picture: "https://image.tmdb.org/t/p/w500/matrix.jpg",
      pictureFrom: { type: "movie", providerId: "603", title: "The Matrix" },
    });
    await expect(
      grace.caller.profiles.setPicture({ kind: "poster", mediaId }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("goes back to initials when the title is deleted", async () => {
    await ada.caller.library.save({ mediaId, status: "want" });
    await ada.caller.profiles.setPicture({ kind: "poster", mediaId });
    await db.delete(media).where(eq(media.id, mediaId));
    expect(await pictureOf("ada")).toBeNull();
  });
});

describe("uploading a picture", () => {
  it("keeps a JPEG, PNG, or WebP under a name that says nothing about whose it is", async () => {
    for (const bytes of [JPEG, PNG, WEBP]) {
      await ada.caller.profiles.uploadPicture({ data: base64(bytes) });
    }
    const picture = await pictureOf("ada");
    expect(picture).toMatch(
      /^https:\/\/store\.public\.blob\.vercel-storage\.com\/pictures\/[0-9a-f-]{36}\.webp$/,
    );
    expect(picture).not.toContain("ada");
    expect([...stored]).toEqual([picture]);
  });

  it("refuses anything that is not a JPEG, PNG, or WebP, whatever it claims", async () => {
    for (const bytes of [Buffer.from("GIF89a....."), Buffer.from("<svg onload='x'/>")]) {
      await expect(
        ada.caller.profiles.uploadPicture({ data: base64(bytes) }),
      ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    }
    await expect(ada.caller.profiles.uploadPicture({ data: "not base64!" })).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });
    expect(stored.size).toBe(0);
  });

  it("refuses a picture over 2 MB", async () => {
    const large = Buffer.concat([JPEG, Buffer.alloc(2 * 1024 * 1024)]);
    await expect(ada.caller.profiles.uploadPicture({ data: base64(large) })).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });
    expect(stored.size).toBe(0);
  });

  it("deletes the upload when another picture is chosen, and when the account is deleted", async () => {
    await ada.caller.profiles.uploadPicture({ data: base64(PNG) });
    await ada.caller.profiles.setPicture({ kind: "drawn", drawing: "robot" });
    expect(stored.size).toBe(0);

    await ada.caller.profiles.uploadPicture({ data: base64(PNG) });
    expect(stored.size).toBe(1);
    await ada.caller.profiles.deleteAccount();
    expect(stored.size).toBe(0);
  });
});

describe("reporting a picture", () => {
  const owner = () => signedInAs("Reviewer");

  it("keeps the picture with the report, and refuses someone with no picture or oneself", async () => {
    await expect(
      grace.caller.safety.report({ subject: "picture", username: "ada", reason: "Nothing" }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await ada.caller.profiles.uploadPicture({ data: base64(PNG) });
    await expect(
      ada.caller.safety.report({ subject: "picture", username: "ada", reason: "Mine" }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });

    await grace.caller.safety.report({ subject: "picture", username: "ada", reason: "Rude" });
    const [report] = await db.select().from(reports);
    expect(report).toMatchObject({
      subject: "picture",
      aboutUserId: ada.user.id,
      quoted: await pictureOf("ada"),
    });
  });

  it("is not possible across a block", async () => {
    await ada.caller.profiles.setPicture({ kind: "drawn", drawing: "ghost" });
    await ada.caller.safety.block({ username: "grace" });
    await expect(
      grace.caller.safety.report({ subject: "picture", username: "ada", reason: "Rude" }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("lets a reviewer put the person back to initials, deleting the upload and closing every report about it", async () => {
    const asOwner = (await owner()).caller;
    await ada.caller.profiles.uploadPicture({ data: base64(PNG) });
    await grace.caller.safety.report({ subject: "picture", username: "ada", reason: "Rude" });
    await asOwner.safety.report({ subject: "picture", username: "ada", reason: "Also rude" });
    await expect(
      grace.caller.safety.resolve({
        id: "00000000-0000-4000-8000-000000000000",
        outcome: "removed",
      }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });

    const [first] = await asOwner.safety.reports({ view: "open" });
    expect(first).toMatchObject({ subject: "picture", about: { username: "ada" }, gone: false });
    await asOwner.safety.resolve({ id: first?.id ?? "", outcome: "removed" });

    expect(await pictureOf("ada")).toBeNull();
    expect(stored.size).toBe(0);
    const left = await db.select({ resolvedAt: reports.resolvedAt }).from(reports);
    expect(left.every((report) => report.resolvedAt !== null)).toBe(true);
  });

  it("leaves a picture chosen since the report alone", async () => {
    const asOwner = (await owner()).caller;
    await ada.caller.profiles.setPicture({ kind: "drawn", drawing: "pirate" });
    await grace.caller.safety.report({ subject: "picture", username: "ada", reason: "Rude" });
    await ada.caller.profiles.setPicture({ kind: "drawn", drawing: "knight" });

    const [report] = await asOwner.safety.reports({ view: "open" });
    expect(report?.gone).toBe(true);
    await asOwner.safety.resolve({ id: report?.id ?? "", outcome: "removed" });
    expect(await pictureOf("ada")).toBe("drawn:knight");
    const [profile] = await db
      .select({ kind: profiles.pictureKind })
      .from(profiles)
      .where(eq(profiles.userId, ada.user.id));
    expect(profile?.kind).toBe("drawn");
  });
});

describe("a club's uploaded banner", () => {
  async function clubWithBanner() {
    const { id } = await ada.caller.clubs.create({
      name: "Film night",
      description: "",
      mediaTypes: ["movie"],
      access: "public",
    });
    await ada.caller.clubs.uploadPicture({ id, data: base64(PNG) });
    expect(stored.size).toBe(1);
    return id;
  }
  const bannerOf = async (id: string) => (await grace.caller.clubs.get({ id })).picture;

  it("is deleted with the club", async () => {
    const id = await clubWithBanner();
    await grace.caller.clubs.remove({ id });
    expect(stored.size).toBe(1);
    await ada.caller.clubs.remove({ id });
    expect(stored.size).toBe(0);
  });

  it("is deleted with its admin's account only when nobody is left to run the club", async () => {
    await clubWithBanner();
    await ada.caller.profiles.deleteAccount();
    expect(await db.select().from(clubs)).toHaveLength(0);
    expect(stored.size).toBe(0);

    ada = await signedInAs("Ada");
    const id = await clubWithBanner();
    await db.insert(clubMembers).values({ clubId: id, userId: grace.user.id });
    await ada.caller.profiles.deleteAccount();
    expect(await bannerOf(id)).toContain("https://");
    expect(stored.size).toBe(1);
  });

  it("can be reported by others, and removed by a reviewer with every report about it", async () => {
    const id = await clubWithBanner();
    const reviewer = (await signedInAs("Reviewer")).caller;
    const about = { subject: "club_picture", clubId: id, reason: "Rude" } as const;
    await expect(ada.caller.safety.report(about)).rejects.toMatchObject({ code: "NOT_FOUND" });
    await grace.caller.safety.report(about);
    await reviewer.safety.report(about);

    const [report] = await reviewer.safety.reports({ view: "open" });
    expect(report).toMatchObject({
      subject: "club_picture",
      about: { username: "ada" },
      where: { club: { name: "Film night" } },
      gone: false,
      reports: [{ by: "reviewer" }, { by: "grace" }],
    });
    await reviewer.safety.resolve({ id: report?.id ?? "", outcome: "removed" });

    expect(await bannerOf(id)).toBeNull();
    expect(stored.size).toBe(0);
    const left = await db.select({ resolvedAt: reports.resolvedAt }).from(reports);
    expect(left.every(({ resolvedAt }) => resolvedAt !== null)).toBe(true);
  });

  it("cannot be reported once gone, or by someone an invite-only club is hidden from", async () => {
    const id = await clubWithBanner();
    const about = { subject: "club_picture", clubId: id, reason: "Rude" } as const;
    await ada.caller.clubs.setPicture({ id, choice: { kind: "none" } });
    await expect(grace.caller.safety.report(about)).rejects.toMatchObject({ code: "NOT_FOUND" });

    await ada.caller.clubs.uploadPicture({ id, data: base64(PNG) });
    await db.update(clubs).set({ access: "invite_only" }).where(eq(clubs.id, id));
    await expect(grace.caller.safety.report(about)).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("leaves a banner chosen since the report alone", async () => {
    const id = await clubWithBanner();
    const reviewer = (await signedInAs("Reviewer")).caller;
    await grace.caller.safety.report({ subject: "club_picture", clubId: id, reason: "Rude" });
    await ada.caller.clubs.uploadPicture({ id, data: base64(PNG) });

    const [report] = await reviewer.safety.reports({ view: "open" });
    expect(report?.gone).toBe(true);
    await reviewer.safety.resolve({ id: report?.id ?? "", outcome: "removed" });
    expect(await bannerOf(id)).toContain("https://");
  });
});
