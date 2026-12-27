"use client";

import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { useTRPC } from "@/trpc/client";

type Kind = "alerts" | "followers" | "clubs" | "recommended" | "replies" | "likes";

export function MarkSeen({ kind }: { kind: Kind }) {
  const trpc = useTRPC();
  const router = useRouter();
  const whenDone = { onSuccess: () => router.refresh() };
  const marks = {
    alerts: useMutation(trpc.alerts.markSeen.mutationOptions(whenDone)),
    followers: useMutation(trpc.follows.markSeen.mutationOptions(whenDone)),
    clubs: useMutation(trpc.discussions.markSeen.mutationOptions(whenDone)),
    recommended: useMutation(trpc.recommend.markSeen.mutationOptions(whenDone)),
    replies: useMutation(trpc.reviews.markRepliesSeen.mutationOptions(whenDone)),
    likes: useMutation(trpc.reactions.markSeen.mutationOptions(whenDone)),
  };
  const { mutate } = marks[kind];
  const done = useRef(false);

  useEffect(() => {
    if (done.current) return;
    done.current = true;
    mutate();
  }, [mutate]);
  return null;
}
