"use client";

import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "@/components/ui/toast";
import { useTRPC } from "@/trpc/client";

type Props = {
  reportId: string;

  removes: "review" | "reply" | "picture" | null;
};

export function ResolveReport({ reportId, removes }: Props) {
  const trpc = useTRPC();
  const router = useRouter();
  const [failed, setFailed] = useState(false);
  const resolve = useMutation(trpc.safety.resolve.mutationOptions());

  async function close(remove: boolean) {
    setFailed(false);
    try {
      await resolve.mutateAsync({
        id: reportId,
        removeReview: remove && removes === "review",
        removeReply: remove && removes === "reply",
        removePicture: remove && removes === "picture",
      });
    } catch {
      setFailed(true);
      return;
    }
    toast(
      !remove
        ? "Report closed"
        : removes === "picture"
          ? "Picture removed and report closed"
          : removes === "reply"
            ? "Reply deleted and report closed"
            : "Review deleted and report closed",
    );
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
      {removes && (
        <button
          type="button"
          className="btn btn--soft btn--sm"
          disabled={resolve.isPending}
          onClick={() => close(true)}
        >
          {removes === "picture"
            ? "Remove the picture and close"
            : removes === "reply"
              ? "Delete the reply and close"
              : "Delete the review and close"}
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
