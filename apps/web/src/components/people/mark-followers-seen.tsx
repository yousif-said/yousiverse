"use client";

import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { useTRPC } from "@/trpc/client";

/**
 * Records that the viewer has now been shown their new followers, so the count beside
 * "Notifications" clears. They stay listed on the page for a month.
 */
export function MarkFollowersSeen() {
  const trpc = useTRPC();
  const router = useRouter();
  const { mutate } = useMutation(
    trpc.follows.markSeen.mutationOptions({ onSuccess: () => router.refresh() }),
  );
  const done = useRef(false);

  useEffect(() => {
    if (done.current) return;
    done.current = true;
    mutate();
  }, [mutate]);
  return null;
}
