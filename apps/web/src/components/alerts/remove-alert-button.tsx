"use client";

import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/ui/icon";
import { toast } from "@/components/ui/toast";
import { useTRPC } from "@/trpc/client";

type Props = {
  alertId: string;
  label: string;
};

export function RemoveAlertButton({ alertId, label }: Props) {
  const trpc = useTRPC();
  const router = useRouter();
  const remove = useMutation(trpc.alerts.remove.mutationOptions());
  const restore = useMutation(trpc.alerts.restore.mutationOptions());

  async function putBack(removed: Awaited<ReturnType<typeof remove.mutateAsync>>) {
    try {
      await restore.mutateAsync(removed);
      router.refresh();
    } catch {
      toast("Couldn't put the alert back. Set it again from the title's page.", { failed: true });
    }
  }

  async function removeAlert() {
    try {
      const removed = await remove.mutateAsync({ id: alertId });
      toast("Alert removed", { action: { label: "Undo", run: () => void putBack(removed) } });
      router.refresh();
    } catch {
      toast("Couldn't remove the alert. Try again.", { failed: true });
    }
  }

  return (
    <button
      type="button"
      className="iconbtn iconbtn--sm"
      onClick={removeAlert}
      disabled={remove.isPending}
      aria-label={label}
    >
      <Icon name="x" size="sm" />
    </button>
  );
}
