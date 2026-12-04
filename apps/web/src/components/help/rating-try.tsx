"use client";

import { type CSSProperties, useState } from "react";
import { Medium } from "@/components/media/medium";
import { formatRating } from "@/lib/format";
import { statusLabel } from "@/lib/library";

/** How everyone's ratings spread, from 0 to 10, as heights out of 100. */
const SPREAD = [4, 3, 6, 8, 14, 22, 38, 64, 92, 70, 34];
const MOST = 40;

/** The rating scale to play with, for the one step of the tour with no page of its own. It stores nothing. */
export function RatingTry() {
  const [rating, setRating] = useState(33);
  const [saved, setSaved] = useState(false);
  const at = { "--at": `${(rating / MOST) * 100}%` } as CSSProperties;

  return (
    <div className="fig fig--live">
      <div className="fig__dial">
        <div className="fig__foot">
          <span className="fig__num">{formatRating(rating)}</span>
          <Medium type="movie" />
        </div>
        <div>
          <div className="fig__scale">
            {SPREAD.map((height, point) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: each bar is a fixed point on the scale, never reordered.
              <i key={point} style={{ "--v": height } as CSSProperties} />
            ))}
            <span className="fig__needle" style={at} />
            <input
              type="range"
              className="fig__range"
              aria-label="Try rating a movie"
              aria-valuetext={`${formatRating(rating)} out of 10`}
              min={0}
              max={MOST}
              value={rating}
              onChange={(event) => {
                setRating(event.currentTarget.valueAsNumber);
                setSaved(false);
              }}
            />
          </div>
          <div className="fig__ticks mt-2">
            <span>0</span>
            <span>5</span>
            <span>10</span>
          </div>
        </div>
        <div className="fig__foot">
          <span className="hint" role="status">
            {saved
              ? `${statusLabel("finished", "movie")}, rated ${formatRating(rating)}`
              : "Drag the needle"}
          </span>
          <button type="button" className="btn btn--primary btn--sm" onClick={() => setSaved(true)}>
            {saved ? "Saved" : "Save rating"}
          </button>
        </div>
      </div>
    </div>
  );
}
