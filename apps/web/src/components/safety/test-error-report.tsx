"use client";

import { useMutation } from "@tanstack/react-query";
import { toast } from "@/components/ui/toast";
import { useTRPC } from "@/trpc/client";

/**
 * For the owner: makes the server fail once on purpose, to check that error reports arrive.
 * The failure is the point, so it is told as sent, not as something that went wrong.
 */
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
