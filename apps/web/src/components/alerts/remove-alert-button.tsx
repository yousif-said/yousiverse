"use client";

import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Icon } from "@/components/ui/icon";
import { toast } from "@/components/ui/toast";
import type { AlertKind } from "@/lib/alerts";
import { useTRPC } from "@/trpc/client";

type Props = {
  alertId: string;
  /** Names the button, saying which alert it removes. */
  label: string;
  /**
   * What the alert waits for, so Undo can set it again. Only a waiting alert has one: one that
   * came through would be refused, as there is nothing left to wait for.
   */
  restore?: { mediaId: string; kind: AlertKind; targetCents: number | null };
};

/** Removes one of the signed-in person's alerts, waiting or come through. */
export function RemoveAlertButton({ alertId, label, restore }: Props) {
  const trpc = useTRPC();
  const router = useRouter();
  const remove = useMutation(trpc.alerts.remove.mutationOptions());
  const set = useMutation(trpc.alerts.set.mutationOptions());
  const [failed, setFailed] = useState(false);

  async function putBack({ mediaId, kind, targetCents }: NonNullable<Props["restore"]>) {
    try {
      await set.mutateAsync({ mediaId, kind, targetCents: targetCents ?? undefined });
      router.refresh();
    } catch {
      toast("The alert could not be put back. Set it again from the title's page.", {
        failed: true,
      });
    }
  }

  async function removeAlert() {
    setFailed(false);
    try {
      await remove.mutateAsync({ id: alertId });
      toast(
        "Alert removed",
        restore && { action: { label: "Undo", run: () => void putBack(restore) } },
      );
      router.refresh();
    } catch {
      setFailed(true);
    }
  }

  return (
    <span className="control">
      <button
        type="button"
        className="iconbtn iconbtn--sm"
        onClick={removeAlert}
        disabled={remove.isPending}
        aria-label={label}
      >
        <Icon name="x" size="sm" />
      </button>
      {failed && (
        <span role="alert" className="error">
          That did not go through. Check your connection and try again.
        </span>
      )}
    </span>
  );
}
