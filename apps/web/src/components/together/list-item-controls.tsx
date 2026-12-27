"use client";

import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/ui/icon";
import { toast } from "@/components/ui/toast";
import { useTRPC } from "@/trpc/client";

type Item = { listId: string; mediaId: string; title: string };

export function RemoveListItemButton({ listId, mediaId, title }: Item) {
  const trpc = useTRPC();
  const router = useRouter();
  const removeItem = useMutation(trpc.lists.removeItem.mutationOptions());
  const addItem = useMutation(trpc.lists.addItem.mutationOptions());

  async function remove() {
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
              try {
                await addItem.mutateAsync({ listId, mediaId });
                router.refresh();
              } catch {
                toast("Couldn't put it back. Add it again from its page.", { failed: true });
              }
            },
          },
        },
      );
      router.refresh();
    } catch {
      toast("Couldn't remove it. Try again.", { failed: true });
    }
  }

  return (
    <button
      type="button"
      className="iconbtn iconbtn--sm"
      onClick={remove}
      disabled={removeItem.isPending}
      aria-label={`Remove ${title} from this list`}
    >
      <Icon name="x" size="sm" />
    </button>
  );
}
