import { midSentence, untilLabel } from "../../lib/days";
import type { LibraryEntry } from "../../lib/library";

type Progress = NonNullable<LibraryEntry["progress"]>;

export function progressInWords(
  progress: Progress,
  today: string,
): { text: string; value: number } {
  const { next } = progress;
  if (!next) return { text: "All caught up", value: 100 };
  const episode = `Season ${next.seasonNumber}, episode ${next.episodeNumber}`;
  const value = (next.watchedInSeason / next.inSeason) * 100;
  if (!next.airDate) return { text: `${episode} has no date yet`, value };
  return next.airDate <= today
    ? { text: `${episode} is next`, value }
    : { text: `${episode} airs ${midSentence(untilLabel(next.airDate, today))}`, value };
}
