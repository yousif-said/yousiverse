import { episodeWatches, libraryEntries, reviews } from "@yousiverse/db/schema";
import { type SQL, sql } from "drizzle-orm";

/**
 * Whether a review's words are kept back from this viewer until they ask for them: its author
 * marked it as giving the story away, and the viewer neither wrote it nor has finished the
 * title (for an episode's review, watched the episode). For any query that selects from `reviews`.
 */
export function spoilerKeptFrom(viewerId: string): SQL<boolean> {
  const finished = sql`exists (select 1 from ${libraryEntries} where ${libraryEntries.userId} = ${viewerId} and ${libraryEntries.mediaId} = ${reviews.mediaId} and ${libraryEntries.status} = 'finished')`;
  const watched = sql`exists (select 1 from ${episodeWatches} where ${episodeWatches.userId} = ${viewerId} and ${episodeWatches.episodeId} = ${reviews.episodeId})`;
  return sql<boolean>`(${reviews.spoiler} and ${reviews.userId} <> ${viewerId} and not (case when ${reviews.episodeId} is null then ${finished} else ${watched} end))`;
}
