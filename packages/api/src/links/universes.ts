import type { Database } from "@yousiverse/db";
import {
  type LinkKind,
  linkSuggestions,
  media,
  mediaLinks,
  universes,
} from "@yousiverse/db/schema";
import { and, asc, eq, inArray, isNotNull, sql } from "drizzle-orm";
import { titleSummary, withPages } from "../titles";
import { commonName, franchiseNamed } from "./naming";

const MAX_UNIVERSE_TITLES = 300;

const MAX_LINKS = 5_000;

const linkFields = {
  fromMediaId: mediaLinks.fromMediaId,
  toMediaId: mediaLinks.toMediaId,
  kind: mediaLinks.kind,
};
const namingFields = {
  mediaId: universes.mediaId,
  name: universes.name,
  description: universes.description,
};

type Link = { fromMediaId: string; toMediaId: string; kind: LinkKind };
type Naming = { mediaId: string; name: string; description: string | null };
type Franchise = { mediaId: string; franchise: string | null };
type Title = Awaited<ReturnType<typeof titlesOf>>[number];

export type Universe = {
  id: string;
  name: string;
  description: string | null;
  named: boolean;
  titles: Title[];
  links: Link[];
};

async function titlesOf(db: Database, mediaIds: string[]) {
  const titles = await db.select(titleSummary).from(media).where(inArray(media.id, mediaIds));
  return withPages(titles);
}

function namingsOf(db: Database, mediaIds?: string[]) {
  return db
    .select(namingFields)
    .from(universes)
    .where(mediaIds && inArray(universes.mediaId, mediaIds))
    .orderBy(asc(universes.updatedAt), asc(universes.id));
}

function franchisesOf(db: Database, mediaIds: string[]): Promise<Franchise[]> {
  return db
    .select({ mediaId: linkSuggestions.mediaId, franchise: linkSuggestions.franchise })
    .from(linkSuggestions)
    .where(
      and(
        eq(linkSuggestions.state, "approved"),
        isNotNull(linkSuggestions.franchise),
        inArray(linkSuggestions.mediaId, mediaIds),
      ),
    );
}

const yearOf = (title: Title) =>
  title.releaseYear ?? (title.releaseDate ? Number(title.releaseDate.slice(0, 4)) : null);

function byRelease(a: Title, b: Title): number {
  const [yearA, yearB] = [yearOf(a), yearOf(b)];
  if (yearA !== yearB) return (yearA ?? Infinity) - (yearB ?? Infinity);
  if (a.releaseDate !== b.releaseDate) {
    if (!a.releaseDate) return -1;
    if (!b.releaseDate) return 1;
    return a.releaseDate < b.releaseDate ? -1 : 1;
  }
  return a.title.localeCompare(b.title, "en") || (a.mediaId < b.mediaId ? -1 : 1);
}

function assemble(
  titles: Title[],
  links: Link[],
  namings: Naming[],
  franchises: Franchise[],
): Universe | null {
  if (titles.length > MAX_UNIVERSE_TITLES) {
    console.error(`A universe has more than ${MAX_UNIVERSE_TITLES} titles; the rest are left out.`);
  }
  const inOrder = [...titles].sort(byRelease).slice(0, MAX_UNIVERSE_TITLES);
  const [oldest] = inOrder;
  if (!oldest || inOrder.length < 2) return null;

  const members = new Set(inOrder.map((title) => title.mediaId));
  const naming = namings.find((candidate) => members.has(candidate.mediaId));
  const named = franchises.flatMap(({ mediaId, franchise }) =>
    franchise && members.has(mediaId) ? franchise : [],
  );
  return {
    id: oldest.mediaId,
    name:
      naming?.name ??
      franchiseNamed(named) ??
      commonName(inOrder.map((title) => title.title)) ??
      oldest.title,
    description: naming?.description ?? null,
    named: Boolean(naming),
    titles: inOrder,
    links: links.filter((link) => members.has(link.fromMediaId) && members.has(link.toMediaId)),
  };
}

async function membersOf(db: Database, mediaId: string): Promise<string[]> {
  const rows = await db.execute<{ id: string }>(sql`
    with recursive members(id) as (
      select ${mediaId}::uuid
      union
      select case when ${mediaLinks.fromMediaId} = members.id
        then ${mediaLinks.toMediaId} else ${mediaLinks.fromMediaId} end
      from members
      join ${mediaLinks} on members.id in (${mediaLinks.fromMediaId}, ${mediaLinks.toMediaId})
    )
    select id from members limit ${MAX_UNIVERSE_TITLES + 1}
  `);
  return rows.map((row) => row.id);
}

export async function findUniverse(db: Database, mediaId: string): Promise<Universe | null> {
  const memberIds = await membersOf(db, mediaId);
  if (memberIds.length < 2) return null;

  const [titles, links, namings, franchises] = await Promise.all([
    titlesOf(db, memberIds),
    db.select(linkFields).from(mediaLinks).where(inArray(mediaLinks.fromMediaId, memberIds)),
    namingsOf(db, memberIds),
    franchisesOf(db, memberIds),
  ]);
  return assemble(titles, links, namings, franchises);
}

function connectedGroups(links: Link[]): { mediaIds: string[]; links: Link[] }[] {
  const linksAt = new Map<string, Link[]>();
  for (const link of links) {
    for (const end of [link.fromMediaId, link.toMediaId]) {
      const known = linksAt.get(end);
      if (known) known.push(link);
      else linksAt.set(end, [link]);
    }
  }

  const seen = new Set<string>();
  const groups: { mediaIds: string[]; links: Link[] }[] = [];
  for (const start of linksAt.keys()) {
    if (seen.has(start)) continue;
    seen.add(start);
    const group = { mediaIds: [start], links: [] as Link[] };
    for (const mediaId of group.mediaIds) {
      for (const link of linksAt.get(mediaId) ?? []) {
        const outgoing = link.fromMediaId === mediaId;
        if (outgoing) group.links.push(link);
        const other = outgoing ? link.toMediaId : link.fromMediaId;
        if (seen.has(other)) continue;
        seen.add(other);
        group.mediaIds.push(other);
      }
    }
    groups.push(group);
  }
  return groups;
}

export async function listUniverses(db: Database): Promise<Universe[]> {
  const links = await db
    .select(linkFields)
    .from(mediaLinks)
    .orderBy(asc(mediaLinks.createdAt), asc(mediaLinks.id))
    .limit(MAX_LINKS);
  if (links.length === 0) return [];
  if (links.length === MAX_LINKS) {
    console.error(`The index reads ${MAX_LINKS} verified links; any newer ones are left out.`);
  }

  const groups = connectedGroups(links);
  const linkedIds = groups.flatMap((group) => group.mediaIds);
  const [titles, namings, franchises] = await Promise.all([
    titlesOf(db, linkedIds),
    namingsOf(db),
    franchisesOf(db, linkedIds),
  ]);
  const titleOf = new Map(titles.map((title) => [title.mediaId, title]));

  return groups
    .flatMap((group) => {
      const members = group.mediaIds.flatMap((mediaId) => titleOf.get(mediaId) ?? []);
      return assemble(members, group.links, namings, franchises) ?? [];
    })
    .sort((a, b) => b.titles.length - a.titles.length || a.name.localeCompare(b.name, "en"));
}

export async function nameUniverse(
  db: Database,
  universe: Universe,
  naming: { name: string; description: string | null },
  updatedBy: string,
): Promise<void> {
  const memberIds = universe.titles.map((title) => title.mediaId);
  await db.transaction(async (tx) => {
    const [kept, ...spare] = await tx
      .select({ id: universes.id })
      .from(universes)
      .where(inArray(universes.mediaId, memberIds))
      .orderBy(asc(universes.updatedAt), asc(universes.id));
    if (!kept) {
      const changes = { ...naming, updatedBy, updatedAt: new Date() };
      await tx
        .insert(universes)
        .values({ mediaId: universe.id, ...changes })
        .onConflictDoUpdate({ target: universes.mediaId, set: changes });
      return;
    }
    await tx
      .update(universes)
      .set({ ...naming, updatedBy })
      .where(eq(universes.id, kept.id));
    const spareIds = spare.map((row) => row.id);
    if (spareIds.length > 0) await tx.delete(universes).where(inArray(universes.id, spareIds));
  });
}
