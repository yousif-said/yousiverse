"use client";

import { useMutation } from "@tanstack/react-query";
import { toast } from "@/components/ui/toast";
import { useTRPC } from "@/trpc/client";

export function TestErrorReport() {
  const trpc = useTRPC();
  const fail = useMutation(
    trpc.safety.failOnPurpose.mutationOptions({
      onError: (error) => {
        if (error.data?.code === "INTERNAL_SERVER_ERROR") {
          toast("Test error sent. It should show in Sentry within a minute.");
        } else {
          toast("The test error could not be sent. Check your connection and try again.", {
            failed: true,
          });
        }
      },
    }),
  );

  return (
    <button
      type="button"
      className="btn btn--soft btn--sm"
      disabled={fail.isPending}
      onClick={() => fail.mutate()}
    >
      Send a test error report
    </button>
  );
}
