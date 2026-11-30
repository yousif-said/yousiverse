import type { CSSProperties } from "react";
import { usToday } from "@/lib/days";
import type { LibraryEntry } from "@/lib/library";
import { progressInWords } from "./progress-words";

/** How far through a show the signed-in person is: the next episode, and the season's bar. */
export function ProgressLine({ entry }: { entry: LibraryEntry }) {
  if (!entry.progress) return null;
  const inWords = progressInWords(entry.progress, usToday());
  return (
    <div className="hero__progress">
      <span>{inWords.text}</span>
      <div className="bar" aria-hidden="true" style={{ "--v": inWords.value } as CSSProperties}>
        <i />
      </div>
    </div>
  );
}
