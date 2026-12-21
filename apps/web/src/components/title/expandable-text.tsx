"use client";

import { useState } from "react";

type Props = {
  text: string;
  limit?: number;
};

export function ExpandableText({ text, limit = 220 }: Props) {
  const [expanded, setExpanded] = useState(false);
  const long = text.length > limit;

  return (
    <div className="facts__about">
      <p className={long && !expanded ? "facts__about-text clamped" : "facts__about-text"}>
        {text}
      </p>
      {long && (
        <button
          type="button"
          className="link facts__more-btn"
          aria-expanded={expanded}
          onClick={() => setExpanded((prev) => !prev)}
        >
          {expanded ? "Show less" : "Read more"}
        </button>
      )}
    </div>
  );
}
