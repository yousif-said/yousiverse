import { media } from "@yousiverse/db/schema";
import { between, isNotNull, type SQL } from "drizzle-orm";
import { ERAS, type Era } from "./words";

export const titleSummary = {
  mediaId: media.id,
  type: media.type,
  providerId: media.providerId,
  title: media.title,
  releaseDate: media.releaseDate,
  releaseYear: media.releaseYear,
  posterUrl: media.posterUrl,
  backdropUrl: media.backdropUrl,
  artHue: media.artHue,
  artSaturation: media.artSaturation,
  posterAspect: media.posterAspect,
};

export function releasedIn(slug: Era | undefined): SQL | undefined {
  const era = ERAS.find((each) => each.slug === slug);
  return era && between(media.releaseYear, era.from, era.to);
}

export const hasPage = isNotNull(media.providerId);

export function withPages<Row extends { providerId: string | null }>(
  rows: Row[],
): (Row & { providerId: string })[] {
  return rows.flatMap((row) => (row.providerId ? { ...row, providerId: row.providerId } : []));
}
