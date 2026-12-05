"use client";

import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { useTRPC } from "@/trpc/client";

/**
 * Records that the viewer has now been shown what their clubs posted, so the count beside
 * "Notifications" clears. The discussions stay listed for two weeks.
 */
export function MarkClubNewsSeen() {
  const trpc = useTRPC();
  const router = useRouter();
  const { mutate } = useMutation(
    trpc.discussions.markSeen.mutationOptions({ onSuccess: () => router.refresh() }),
  );
  const done = useRef(false);

  useEffect(() => {
    if (done.current) return;
    done.current = true;
    mutate();
  }, [mutate]);
  return null;
}
