"use client";

import Link from "next/link";
import { type ComponentProps, useEffect, useRef, useState, ViewTransition } from "react";

type Props = ComponentProps<typeof Link> & {
  morph?: string;
};

function opensHere(event: MouseEvent): boolean {
  return event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
}

export function ArtLink({ morph, prefetch = false, ...props }: Props) {
  const link = useRef<HTMLAnchorElement>(null);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    const scope = link.current?.closest(".card") ?? link.current;
    if (!morph || !scope) return;
    const name = (event: Event) => {
      const opened = event.target instanceof Element && event.target.closest("a");
      if (opened && opensHere(event as MouseEvent)) setLeaving(true);
    };
    scope.addEventListener("click", name, true);
    return () => scope.removeEventListener("click", name, true);
  }, [morph]);

  return (
    <ViewTransition name={leaving ? morph : undefined} share="morph" default="none">
      <Link ref={link} prefetch={prefetch} {...props} />
    </ViewTransition>
  );
}
