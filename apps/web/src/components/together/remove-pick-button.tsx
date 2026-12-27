"use client";

import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { toast } from "@/components/ui/toast";
import { useTRPC } from "@/trpc/client";

type Props = {
  clubId: string;
  mediaId: string;
  title: string;
  mine: boolean;
};

export function RemovePickButton({ clubId, mediaId, title, mine }: Props) {
  const trpc = useTRPC();
  const router = useRouter();
  const removePick = useMutation(trpc.clubs.removePick.mutationOptions());
  const addPick = useMutation(trpc.clubs.addPick.mutationOptions());

  async function remove() {
    try {
      await removePick.mutateAsync({ id: clubId, mediaId });
      toast(
        <>
          <cite>{title}</cite>: removed from the club's picks
        </>,
        mine
          ? {
              action: {
                label: "Undo",
                run: async () => {
                  try {
                    await addPick.mutateAsync({ id: clubId, mediaId });
                    router.refresh();
                  } catch {
                    toast(
                      <>
                        Couldn't put <cite>{title}</cite> back. Pick it again from its page.
                      </>,
                      {
                        failed: true,
                      },
                    );
                  }
                },
              },
            }
          : undefined,
      );
      router.refresh();
    } catch {
      toast("Couldn't remove it. Try again.", { failed: true });
    }
  }

  return (
    <button
      type="button"
      className="link"
      onClick={remove}
      disabled={removePick.isPending}
      aria-label={`Remove ${title} from this club's picks`}
    >
      Remove
    </button>
  );
}
