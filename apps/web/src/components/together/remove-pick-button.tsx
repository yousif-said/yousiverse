"use client";

import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "@/components/ui/toast";
import { useTRPC } from "@/trpc/client";

type Props = {
  clubId: string;
  mediaId: string;
  title: string;
  /** Whether the viewer picked it, so putting it back keeps it theirs. */
  mine: boolean;
};

/** Takes a title out of a club's picks, for the member who picked it and for the club's owner. */
export function RemovePickButton({ clubId, mediaId, title, mine }: Props) {
  const trpc = useTRPC();
  const router = useRouter();
  const [failed, setFailed] = useState(false);
  const removePick = useMutation(trpc.clubs.removePick.mutationOptions());
  const addPick = useMutation(trpc.clubs.addPick.mutationOptions());

  async function remove() {
    setFailed(false);
    try {
      await removePick.mutateAsync({ id: clubId, mediaId });
      // Picking it again would credit the owner with someone else's pick, so only the picker gets Undo.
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
                        <cite>{title}</cite> could not be put back. Pick it again from its page.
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
      setFailed(true);
    }
  }

  return (
    <>
      <button
        type="button"
        className="link"
        onClick={remove}
        disabled={removePick.isPending}
        aria-label={`Remove ${title} from this club's picks`}
      >
        Remove
      </button>
      {failed && (
        <span className="error block" role="alert">
          Could not remove it. Try again.
        </span>
      )}
    </>
  );
}
