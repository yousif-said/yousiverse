import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { RouterInputs } from "@yousiverse/api";
import { useState } from "react";
import { messageOf, useTRPC } from "@/lib/api";
import { confirmAction } from "@/lib/confirm";
import { Button } from "./button";
import { Field } from "./field";
import { Sheet } from "./sheet";
import { Text } from "./text";

type Reported = RouterInputs["safety"]["report"];
type Without<Input> = Input extends { reason: string } ? Omit<Input, "reason"> : never;

export type SafetyTarget = {
  /** What is reported, in words: “@maya's reply”. */
  what: string;
  /** Who wrote it, and so who can be blocked. */
  username: string;
  about: Without<Reported>;
};

/** Reporting something, or blocking whoever wrote it. */
export function SafetySheet({
  target,
  onClose,
}: {
  target: SafetyTarget | null;
  onClose: () => void;
}) {
  return (
    <Sheet open={target !== null} onClose={onClose} title={target ? `Report ${target.what}` : ""}>
      {target && <Choices target={target} onClose={onClose} />}
    </Sheet>
  );
}

function Choices({ target, onClose }: { target: SafetyTarget; onClose: () => void }) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const { username } = target;
  const [reason, setReason] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const report = useMutation(
    trpc.safety.report.mutationOptions({
      onMutate: () => setProblem(null),
      onError: (error) => setProblem(messageOf(error, "Couldn't send the report. Try again.")),
    }),
  );
  const block = useMutation(
    trpc.safety.block.mutationOptions({
      onMutate: () => setProblem(null),
      onSuccess: () => {
        void queryClient.invalidateQueries();
        onClose();
      },
      onError: () => setProblem(`Couldn't block @${username}. Try again.`),
    }),
  );

  async function askToBlock() {
    const agreed = await confirmAction({
      title: `Block @${username}?`,
      body: "You'll unfollow each other and won't see each other's profile, reviews, lists, or activity. They won't be notified.",
      confirm: "Block",
    });
    if (agreed) block.mutate({ username });
  }

  return (
    <>
      {report.isSuccess ? (
        <Text tone="fg2" accessibilityRole="alert">
          Report sent. Thank you.
        </Text>
      ) : (
        <>
          <Field label="What is wrong?" value={reason} onChangeText={setReason} multiline />
          <Button
            label="Send report"
            kind="primary"
            busy={report.isPending}
            disabled={!reason.trim()}
            onPress={() => report.mutate({ ...target.about, reason: reason.trim() } as Reported)}
          />
        </>
      )}
      {problem && (
        <Text kind="small" tone="warn" accessibilityRole="alert">
          {problem}
        </Text>
      )}
      <Button label={`Block @${username}`} busy={block.isPending} onPress={askToBlock} />
      <Button label={report.isSuccess ? "Done" : "Cancel"} onPress={onClose} />
    </>
  );
}
