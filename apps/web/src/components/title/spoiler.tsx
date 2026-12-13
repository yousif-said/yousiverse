"use client";

import { useState } from "react";

type Props = {
  kept: boolean;
  children: React.ReactNode;
};

export function Spoiler({ kept, children }: Props) {
  const [shown, setShown] = useState(!kept);
  if (shown) return <>{children}</>;
  return (
    <span className="spoiler">
      Contains spoilers.{" "}
      <button type="button" className="link" onClick={() => setShown(true)}>
        Show spoilers
      </button>
    </span>
  );
}
