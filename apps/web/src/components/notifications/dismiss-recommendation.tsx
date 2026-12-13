"use client";

import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/ui/icon";
import { toast } from "@/components/ui/toast";
import { useTRPC } from "@/trpc/client";

/**
 * The × beside a title a friend recommended: takes it off the list. The friend is not told,
 * and Undo puts it back, so it never asks.
 */
export function DismissRecommendation({ id, title }: { id: string; title: string }) {
  const trpc = useTRPC();
  const router = useRouter();
  const whenDone = { onSuccess: () => router.refresh() };
  const dismiss = useMutation(trpc.recommend.dismiss.mutationOptions(whenDone));
  const restore = useMutation(trpc.recommend.restore.mutationOptions(whenDone));
  const failed = () =>
    toast("That did not go through. Check your connection and try again.", { failed: true });

  return (
    <button
      type="button"
      className="iconbtn iconbtn--sm"
      aria-label={`Dismiss ${title}`}
      disabled={dismiss.isPending}
      onClick={() =>
        dismiss.mutate(
          { ids: [id] },
          {
            onSuccess: () =>
              toast(
                <>
                  Dismissed <cite>{title}</cite>
                </>,
                {
                  action: { label: "Undo", run: () => restore.mutate({ id }, { onError: failed }) },
                },
              ),
            onError: failed,
          },
        )
      }
    >
      <Icon name="x" size="sm" />
    </button>
  );
}
