"use client";

import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Icon } from "@/components/ui/icon";
import { toast } from "@/components/ui/toast";
import { useTRPC } from "@/trpc/client";

type Props = {
  listId: string;
  mediaIds: string[];
  index: number;
  title: string;
};

export function MoveListItemButtons({ listId, mediaIds, index, title }: Props) {
  const trpc = useTRPC();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const reorder = useMutation(trpc.lists.reorder.mutationOptions());

  async function move(delta: -1 | 1) {
    const nextIndex = index + delta;
    if (nextIndex < 0 || nextIndex >= mediaIds.length || busy) return;
    const nextOrder = [...mediaIds];
    const [moved] = nextOrder.splice(index, 1);
    if (!moved) return;
    nextOrder.splice(nextIndex, 0, moved);
    setBusy(true);
    try {
      await reorder.mutateAsync({ listId, mediaIds: nextOrder });
      router.refresh();
    } catch {
      toast("Could not reorder list", { failed: true });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="inline-flex items-center gap-0.5">
      <button
        type="button"
        className="iconbtn iconbtn--sm"
        disabled={index === 0 || busy}
        aria-label={`Move ${title} up`}
        onClick={() => move(-1)}
      >
        <Icon name="chev-l" size="sm" className="rotate-90" />
      </button>
      <button
        type="button"
        className="iconbtn iconbtn--sm"
        disabled={index === mediaIds.length - 1 || busy}
        aria-label={`Move ${title} down`}
        onClick={() => move(1)}
      >
        <Icon name="chev-r" size="sm" className="rotate-90" />
      </button>
    </div>
  );
}
