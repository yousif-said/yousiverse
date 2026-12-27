"use client";

import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { toast } from "@/components/ui/toast";
import { useTRPC } from "@/trpc/client";

type Props = {
  clubId: string;
  mediaId: string | null;
  title: string;
};

export function CurrentPickButton({ clubId, mediaId, title }: Props) {
  const trpc = useTRPC();
  const router = useRouter();
  const set = useMutation(trpc.clubs.setCurrentPick.mutationOptions());

  async function choose() {
    try {
      await set.mutateAsync({ id: clubId, mediaId });
    } catch {
      toast("Couldn't change the current pick. Try again.", { failed: true });
      return;
    }
    toast(
      mediaId ? (
        <>
          <cite>{title}</cite> is the current pick
        </>
      ) : (
        "The club has no current pick now"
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
      {mediaId ? "Make current pick" : "Clear"}
    </button>
  );
}
