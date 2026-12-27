"use client";

import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { toast } from "@/components/ui/toast";
import { useTRPC } from "@/trpc/client";

export function RestoreSeed({ mediaId, title }: { mediaId: string; title: string }) {
  const trpc = useTRPC();
  const router = useRouter();
  const restore = useMutation(trpc.recommendations.restoreSeed.mutationOptions());

  async function putBack() {
    try {
      await restore.mutateAsync({ mediaId });
      router.refresh();
    } catch {
      toast(
        <>
          <cite>{title}</cite> couldn't be restored. Try again.
        </>,
        { failed: true },
      );
    }
  }

  return (
    <button
      type="button"
      className="btn btn--soft btn--sm"
      disabled={restore.isPending}
      onClick={putBack}
    >
      Restore
    </button>
  );
}
