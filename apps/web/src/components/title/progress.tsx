import type { CSSProperties } from "react";
import { usToday } from "@/lib/days";
import type { LibraryEntry } from "@/lib/library";
import { progressInWords } from "./progress-words";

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
