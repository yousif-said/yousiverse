"use client";

import { useMutation } from "@tanstack/react-query";
import { Button } from "@yousiverse/ui/components/button";
import { useState } from "react";
import { useTRPC } from "@/trpc/client";

export function UnsubscribeButton({ token }: { token: string }) {
  const trpc = useTRPC();
  const unsubscribe = useMutation(trpc.alerts.unsubscribe.mutationOptions());
  const [state, setState] = useState<"asking" | "done" | "failed">("asking");

  async function stop() {
    try {
      await unsubscribe.mutateAsync({ token });
      setState("done");
    } catch {
      setState("failed");
    }
  }

  if (state === "done") {
    return (
      <div className="note" role="status">
        <span>
          Alert emails turned off. Your alerts stay active and you can re-enable emails anytime.
        </span>
      </div>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-4">
      <Button type="button" onClick={stop} disabled={unsubscribe.isPending}>
        Stop alert emails
      </Button>
      {state === "failed" && (
        <p role="alert" className="error">
          Couldn't turn off alert emails. Try again.
        </p>
      )}
    </div>
  );
}
