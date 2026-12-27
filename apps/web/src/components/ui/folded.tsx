"use client";

import { useMutation } from "@tanstack/react-query";
import { createContext, useContext, useState } from "react";
import { useTRPC } from "@/trpc/client";
import { toast } from "./toast";

type Kept = { sections: ReadonlySet<string>; keep: (section: string, on: boolean) => void };

const Folded = createContext<Kept>({ sections: new Set(), keep: () => {} });

type Props = {
  initial: string[];
  children: React.ReactNode;
};

/** Holds the sections a person folded, which their account remembers on every device. */
export function FoldedSections({ initial, children }: Props) {
  const trpc = useTRPC();
  const [sections, setSections] = useState<ReadonlySet<string>>(() => new Set(initial));
  const fold = useMutation(
    trpc.profiles.fold.mutationOptions({
      onError: () => toast("Couldn't save which sections are folded.", { failed: true }),
    }),
  );

  function keep(section: string, on: boolean) {
    const next = new Set(sections);
    if (on) next.add(section);
    else next.delete(section);
    setSections(next);
    fold.mutate({ section, folded: on });
  }

  return <Folded value={{ sections, keep }}>{children}</Folded>;
}

/**
 * Whether a section is folded, and how to fold or unfold it. What is kept is the choice that
 * differs from how the section starts, so one that starts folded is kept as "open:<section>".
 */
export function useFolded(section: string, { startsFolded = false } = {}) {
  const { sections, keep } = useContext(Folded);
  const kept = startsFolded ? `open:${section}` : section;
  const changed = sections.has(kept);
  return {
    folded: changed !== startsFolded,
    toggle: () => keep(kept, !changed),
  };
}
