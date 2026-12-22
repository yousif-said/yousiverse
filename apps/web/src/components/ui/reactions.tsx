"use client";

import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { Icon } from "@/components/ui/icon";
import { toast } from "@/components/ui/toast";
import { useTRPC } from "@/trpc/client";

type Props = {
  kind: "review" | "reply" | "discussion" | "post";
  id: string;
  likes: number;
  dislikes: number;
  liked: boolean | null;
  /** What the viewer wrote shows its counts and takes no press. */
  mine?: boolean;
};

export function Reactions({ kind, id, likes, dislikes, liked, mine = false }: Props) {
  const trpc = useTRPC();
  const [given, setGiven] = useState(liked);
  const set = useMutation(trpc.reactions.set.mutationOptions());
  const count = (side: boolean, stored: number) =>
    stored - (liked === side ? 1 : 0) + (given === side ? 1 : 0);

  async function choose(side: boolean) {
    const before = given;
    const next = given === side ? null : side;
    setGiven(next);
    try {
      await set.mutateAsync({ kind, id, liked: next });
    } catch {
      setGiven(before);
      toast("Couldn't save that. Try again.", { failed: true });
    }
  }

  if (mine && likes === 0 && dislikes === 0) return null;

  return (
    <span className="reacts">
      {([true, false] as const).map((side) => (
        <button
          key={String(side)}
          type="button"
          className="react"
          aria-pressed={mine ? undefined : given === side}
          disabled={mine || set.isPending}
          onClick={() => choose(side)}
        >
          <Icon name={side ? "thumb-up" : "thumb-down"} size="sm" />
          <span className="sr-only">{side ? "Like" : "Dislike"}</span>
          <span className="mono">{count(side, side ? likes : dislikes)}</span>
        </button>
      ))}
    </span>
  );
}
