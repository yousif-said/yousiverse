"use client";

import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Icon } from "@/components/ui/icon";
import { toast } from "@/components/ui/toast";
import { useTRPC } from "@/trpc/client";

type Item = { listId: string; mediaId: string; title: string };

/** Takes a title off a list, for the list's owner. */
export function RemoveListItemButton({ listId, mediaId, title }: Item) {
  const trpc = useTRPC();
  const router = useRouter();
  const [failed, setFailed] = useState(false);
  const removeItem = useMutation(trpc.lists.removeItem.mutationOptions());
  const addItem = useMutation(trpc.lists.addItem.mutationOptions());

  async function remove() {
    setFailed(false);
    try {
      await removeItem.mutateAsync({ listId, mediaId });
      toast(
        <>
          <cite>{title}</cite>: removed from the list
        </>,
        {
          action: {
            label: "Undo",
            run: async () => {
              await addItem.mutateAsync({ listId, mediaId });
              router.refresh();
            },
          },
        },
      );
      router.refresh();
    } catch {
      setFailed(true);
    }
  }

  return (
    <>
      {failed && (
        <span className="error" role="alert">
          Not removed. Try again.
        </span>
      )}
      <button
        type="button"
        className="iconbtn iconbtn--sm"
        onClick={remove}
        disabled={removeItem.isPending}
        aria-label={`Remove ${title} from this list`}
      >
        <Icon name="x" size="sm" />
      </button>
    </>
  );
}
