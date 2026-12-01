"use client";

import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "@/components/ui/toast";
import { useTRPC } from "@/trpc/client";

type Props = { reportId: string; hasReview: boolean };

/** Closes a report as it stands, or by deleting the review it is about. */
export function ResolveReport({ reportId, hasReview }: Props) {
  const trpc = useTRPC();
  const router = useRouter();
  const [failed, setFailed] = useState(false);
  const resolve = useMutation(trpc.safety.resolve.mutationOptions());

  async function close(removeReview: boolean) {
    setFailed(false);
    try {
      await resolve.mutateAsync({ id: reportId, removeReview });
    } catch {
      setFailed(true);
      return;
    }
    toast(removeReview ? "Review deleted and report closed" : "Report closed");
    router.refresh();
  }

  return (
    <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
      <button
        type="button"
        className="btn btn--soft btn--sm"
        disabled={resolve.isPending}
        onClick={() => close(false)}
      >
        Close, nothing to do
      </button>
      {hasReview && (
        <button
          type="button"
          className="btn btn--soft btn--sm"
          disabled={resolve.isPending}
          onClick={() => close(true)}
        >
          Delete the review and close
        </button>
      )}
      {failed && (
        <span className="error" role="alert">
          That did not go through. Try again.
        </span>
      )}
    </div>
  );
}
