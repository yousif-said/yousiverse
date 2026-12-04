"use client";

import { useMutation } from "@tanstack/react-query";
import { Input } from "@yousiverse/ui/components/input";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { PersonRow } from "@/components/people/person-row";
import { Icon } from "@/components/ui/icon";
import { toast } from "@/components/ui/toast";
import { useTRPC } from "@/trpc/client";

type Person = { username: string; name: string; picture: string | null };

/** The owner's list of reviewers: add one by username, or make one an ordinary member again. */
export function ReviewersForm({ reviewers }: { reviewers: Person[] }) {
  const trpc = useTRPC();
  const router = useRouter();
  const [problem, setProblem] = useState<string>();
  const setRole = useMutation(trpc.safety.setRole.mutationOptions());

  async function change(
    username: string,
    role: "reviewer" | "member",
    done: string,
    undo?: () => void,
  ) {
    setProblem(undefined);
    try {
      await setRole.mutateAsync({ username, role });
    } catch (error) {
      const { code } = (error as { data?: { code?: string } }).data ?? {};
      setProblem(
        code === "NOT_FOUND"
          ? "Nobody has that username. Check the spelling."
          : code === "BAD_REQUEST"
            ? "That is an owner, who can already do everything a reviewer can."
            : "That did not go through. Try again in a moment.",
      );
      return false;
    }
    toast(done, undo && { action: { label: "Undo", run: undo } });
    router.refresh();
    return true;
  }

  async function add(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const username = String(new FormData(form).get("username")).trim().replace(/^@/, "");
    if (await change(username, "reviewer", `@${username.toLowerCase()} is now a reviewer`)) {
      form.reset();
    }
  }

  return (
    <>
      <form onSubmit={add} className="field" style={{ maxWidth: 420 }}>
        <label htmlFor="reviewer-username">Make someone a reviewer</label>
        <div style={{ display: "flex", gap: 10 }}>
          <Input
            id="reviewer-username"
            name="username"
            required
            maxLength={21}
            placeholder="Their username"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
          />
          <button type="submit" className="btn btn--primary" disabled={setRole.isPending}>
            Add
          </button>
        </div>
      </form>
      {problem && (
        <p className="error" role="alert">
          {problem}
        </p>
      )}
      {reviewers.length === 0 ? (
        <p className="dim" style={{ marginTop: 22 }}>
          Nobody yet. Until you add someone, you are the only one who can review.
        </p>
      ) : (
        <ul style={{ marginTop: 22, maxWidth: 560 }}>
          {reviewers.map((person) => (
            <PersonRow key={person.username} person={person}>
              <button
                type="button"
                className="iconbtn iconbtn--sm"
                disabled={setRole.isPending}
                aria-label={`Remove ${person.name} as a reviewer`}
                onClick={() =>
                  change(person.username, "member", `${person.name} is no longer a reviewer`, () =>
                    change(person.username, "reviewer", `${person.name} is a reviewer again`),
                  )
                }
              >
                <Icon name="x" size="sm" />
              </button>
            </PersonRow>
          ))}
        </ul>
      )}
    </>
  );
}
