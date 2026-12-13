import { TRPCError } from "@trpc/server";
import { cache } from "react";
import { getMarks, type Marks } from "@/lib/marks";
import { getQueryClient, trpc } from "@/trpc/server";

export { universePath } from "./links";

export const getUniverseOfTitle = cache(async (mediaId: string) => {
  try {
    return await getQueryClient().fetchQuery(trpc.links.universe.queryOptions({ id: mediaId }));
  } catch (error) {
    if (error instanceof TRPCError && error.code === "NOT_FOUND") return null;
    throw error;
  }
});

export async function getUniverseOf(mediaId: string): Promise<{ id: string; name: string } | null> {
  const universe = await getUniverseOfTitle(mediaId);
  return universe && { id: universe.id, name: universe.name };
}

const TITLES_PER_REQUEST = 300;

export async function getMarksOfAll(mediaIds: string[]): Promise<Marks> {
  const ids = [...new Set(mediaIds)];
  const requests: Promise<Marks>[] = [];
  for (let start = 0; start < ids.length; start += TITLES_PER_REQUEST) {
    requests.push(getMarks(ids.slice(start, start + TITLES_PER_REQUEST)));
  }
  const marks = await Promise.all(requests);
  return {
    status: new Map(marks.flatMap((batch) => [...batch.status])),
    rating: new Map(marks.flatMap((batch) => [...batch.rating])),
  };
}
