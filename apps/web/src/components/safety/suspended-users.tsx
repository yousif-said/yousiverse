"use client";

import { useMutation } from "@tanstack/react-query";
import type { RouterOutputs } from "@yousiverse/api";
import { Input } from "@yousiverse/ui/components/input";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { confirmAction } from "@/components/ui/confirm";
import { toast } from "@/components/ui/toast";
import { agoLabel, dayOf, midSentence } from "@/lib/days";
import { useTRPC } from "@/trpc/client";
import { SUSPENDING } from "./settle-report";

type Suspended = RouterOutputs["safety"]["suspended"][number];

const REFUSALS: Record<string, string> = {
  NOT_FOUND: "Nobody has that username. Check the spelling.",
  BAD_REQUEST: "This account can't be suspended",
  FORBIDDEN: "Only the owner can suspend a reviewer",
};

export function SuspendedUsers({ people }: { people: Suspended[] }) {
  const trpc = useTRPC();
  const router = useRouter();
  const [problem, setProblem] = useState<string>();
  const suspend = useMutation(trpc.safety.suspend.mutationOptions());
  const lift = useMutation(trpc.safety.lift.mutationOptions());

  async function add(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const username = String(new FormData(form).get("username")).trim().replace(/^@/, "");
    setProblem(undefined);
    const sure = await confirmAction({
      title: `Suspend @${username}?`,
      body: SUSPENDING,
      confirm: "Suspend",
    });
    if (!sure) return;
    try {
      await suspend.mutateAsync({ username });
    } catch (error) {
      const { code = "" } = (error as { data?: { code?: string } }).data ?? {};
      setProblem(REFUSALS[code] ?? "Couldn't suspend this user. Try again.");
      return;
    }
    form.reset();
    toast("User suspended");
    router.refresh();
  }

  async function restore({ username, name }: Suspended) {
    const sure = await confirmAction({
      title: `Lift the suspension of ${name}?`,
      body: "They can use the app again, and everything they wrote is shown again.",
      confirm: "Lift",
    });
    if (!sure) return;
    try {
      await lift.mutateAsync({ username });
    } catch (error) {
      console.error("Lifting a suspension failed.", error);
      toast("Couldn't lift the suspension. Try again.", { failed: true });
      return;
    }
    toast(`${name} can use the app again`);
    router.refresh();
  }

  return (
    <>
      <form onSubmit={add} className="field askbar">
        <label htmlFor="suspend-username">Suspend a user</label>
        <div className="askbar__row">
          <Input
            id="suspend-username"
            name="username"
            required
            maxLength={21}
            placeholder="Username"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
          />
          <button type="submit" className="btn btn--soft" disabled={suspend.isPending}>
            Suspend
          </button>
        </div>
        {problem && (
          <span className="error" role="alert">
            {problem}
          </span>
        )}
      </form>
      {people.length === 0 ? (
        <div className="empty">
          <p>No suspended users</p>
        </div>
      ) : (
        <ul aria-label="Suspended users">
          {people.map((person) => (
            <li key={person.username} className="person">
              <Avatar
                username={person.username}
                name={person.name}
                picture={person.picture}
                size={40}
              />
              <div className="min-w-0">
                <b>{person.name}</b>
                <span>
                  @{person.username}
                  {person.suspendedAt &&
                    ` · suspended ${midSentence(agoLabel(dayOf(new Date(person.suspendedAt))))}`}
                </span>
              </div>
              <button
                type="button"
                className="btn btn--soft btn--sm"
                disabled={lift.isPending}
                onClick={() => restore(person)}
              >
                Lift
                <span className="sr-only"> the suspension of {person.name}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
