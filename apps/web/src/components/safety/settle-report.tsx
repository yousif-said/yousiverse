"use client";

import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { confirmAction } from "@/components/ui/confirm";
import { toast } from "@/components/ui/toast";
import { outcomeLabel, type Reported, SUBJECTS } from "@/lib/reports";
import { useTRPC } from "@/trpc/client";

type Props = {
  reported: Pick<Reported, "id" | "subject" | "gone" | "canSettle" | "canSuspend"> & {
    name: string | null;
  };
};

export const SUSPENDING =
  "Nobody else will see their profile or anything they wrote, and they can't use the app. Every open report about them is closed. You can lift this later.";

export function SettleReport({ reported }: Props) {
  const { id, subject, gone, name } = reported;
  const trpc = useTRPC();
  const router = useRouter();
  const resolve = useMutation(trpc.safety.resolve.mutationOptions());
  const thing = SUBJECTS[subject].name.toLowerCase();

  async function settle(outcome: "kept" | "removed" | "suspended") {
    try {
      await resolve.mutateAsync({ id, outcome });
    } catch (error) {
      console.error("Settling a report failed.", error);
      toast("Couldn't settle this report. Try again.", { failed: true });
      return;
    }
    toast(outcomeLabel(subject, outcome));
    router.refresh();
  }

  async function remove() {
    const sure = await confirmAction({
      title: `Remove this ${thing}?`,
      body: SUBJECTS[subject].removing,
      confirm: "Remove",
    });
    if (sure) await settle("removed");
  }

  async function suspend() {
    const sure = await confirmAction({
      title: `Suspend ${name}?`,
      body: SUSPENDING,
      confirm: "Suspend",
    });
    if (sure) await settle("suspended");
  }

  if (!reported.canSettle) {
    return <p className="hint">This is about you, so another reviewer has to settle it</p>;
  }
  return (
    <div className="reported__act">
      {gone ? (
        <button
          type="button"
          className="btn btn--soft btn--sm"
          disabled={resolve.isPending}
          onClick={() => settle(subject === "person" ? "kept" : "removed")}
        >
          Close
        </button>
      ) : (
        <button
          type="button"
          className="btn btn--soft btn--sm"
          disabled={resolve.isPending}
          onClick={() => settle("kept")}
        >
          {subject === "person" ? "No action" : `Keep the ${thing}`}
        </button>
      )}
      {!gone && subject !== "person" && (
        <button
          type="button"
          className="btn btn--soft btn--sm btn--danger"
          disabled={resolve.isPending}
          onClick={remove}
        >
          Remove the {thing}
        </button>
      )}
      {reported.canSuspend && (
        <button
          type="button"
          className="btn btn--soft btn--sm btn--danger"
          disabled={resolve.isPending}
          onClick={suspend}
        >
          Suspend {name}
        </button>
      )}
    </div>
  );
}
