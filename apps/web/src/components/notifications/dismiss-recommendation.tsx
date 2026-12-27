"use client";

import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/ui/icon";
import { toast } from "@/components/ui/toast";
import { useTRPC } from "@/trpc/client";

export function DismissRecommendation({ id, title }: { id: string; title: string }) {
  const trpc = useTRPC();
  const router = useRouter();
  const whenDone = { onSuccess: () => router.refresh() };
  const dismiss = useMutation(trpc.recommend.dismiss.mutationOptions(whenDone));
  const restore = useMutation(trpc.recommend.restore.mutationOptions(whenDone));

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
                  action: {
                    label: "Undo",
                    run: () =>
                      restore.mutate(
                        { id },
                        {
                          onError: () =>
                            toast("Couldn't put it back. Try again.", { failed: true }),
                        },
                      ),
                  },
                },
              ),
            onError: () => toast("Couldn't dismiss it. Try again.", { failed: true }),
          },
        )
      }
    >
      <Icon name="x" size="sm" />
    </button>
  );
}
