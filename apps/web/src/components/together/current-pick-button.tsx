"use client";

import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { toast } from "@/components/ui/toast";
import { useTRPC } from "@/trpc/client";

type Props = {
  clubId: string;
  /** The pick to make current, or null to leave the club with none. */
  mediaId: string | null;
  title: string;
};

/** For a club's admin: makes a pick the one the club is on now, or clears it. */
export function CurrentPickButton({ clubId, mediaId, title }: Props) {
  const trpc = useTRPC();
  const router = useRouter();
  const set = useMutation(trpc.clubs.setCurrentPick.mutationOptions());

  async function choose() {
    try {
      await set.mutateAsync({ id: clubId, mediaId });
    } catch {
      toast("That did not go through. Check your connection and try again.", { failed: true });
      return;
    }
    toast(
      mediaId ? (
        <>
          <cite>{title}</cite> is the current pick
        </>
      ) : (
        "Current pick cleared"
      ),
    );
    router.refresh();
  }

  return (
    <button
      type="button"
      className="link"
      disabled={set.isPending}
      aria-label={mediaId ? `Make ${title} the current pick` : `Clear the current pick, ${title}`}
      onClick={choose}
    >
      {mediaId ? "Make current" : "Clear"}
    </button>
  );
}
