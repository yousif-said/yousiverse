"use client";

import { useMutation } from "@tanstack/react-query";
import type { RouterOutputs } from "@yousiverse/api";
import { Button } from "@yousiverse/ui/components/button";
import { Input } from "@yousiverse/ui/components/input";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "@/components/ui/toast";
import { profilePath } from "@/lib/profile";
import { useTRPC } from "@/trpc/client";

type Props = {
  initialProfile: RouterOutputs["profiles"]["me"];
  host: string | null;
  onWelcomed?: (saved: { username: string; name: string }) => void;
};

function namesOf({ name, firstName, lastName }: Props["initialProfile"]) {
  if (firstName) return { firstName, lastName: lastName ?? "" };
  const [first = "", ...rest] = name.trim().split(/\s+/);
  return { firstName: first, lastName: rest.join(" ") };
}

export function ProfileForm({ initialProfile, host, onWelcomed }: Props) {
  const trpc = useTRPC();
  const router = useRouter();
  const [problem, setProblem] = useState<string>();
  const save = useMutation(trpc.profiles.save.mutationOptions());
  const { username } = initialProfile;
  const names = namesOf(initialProfile);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setProblem(undefined);
    try {
      const chosen = {
        username: String(form.get("username")),
        firstName: String(form.get("firstName")),
        lastName: String(form.get("lastName")),
      };
      await save.mutateAsync(chosen);
      if (onWelcomed) {
        onWelcomed({
          username: chosen.username,
          name: `${chosen.firstName} ${chosen.lastName}`.trim(),
        });
        return;
      }
      toast("Profile saved");
      router.refresh();
    } catch (error) {
      const taken = (error as { data?: { code?: string } }).data?.code === "CONFLICT";
      setProblem(
        taken
          ? "That username is taken. Try another."
          : "Couldn't save your profile. Check the fields and try again.",
      );
    }
  }

  return (
    <form onSubmit={submit} className="contents">
      <div className="formrow">
        <div className="field">
          <label htmlFor="first-name">First name</label>
          <Input
            id="first-name"
            name="firstName"
            required
            maxLength={40}
            autoComplete="given-name"
            defaultValue={names.firstName}
          />
        </div>
        <div className="field">
          <label htmlFor="last-name">
            Last name <span className="hint">(optional)</span>
          </label>
          <Input
            id="last-name"
            name="lastName"
            maxLength={40}
            autoComplete="family-name"
            defaultValue={names.lastName}
          />
        </div>
      </div>
      <div className="formrow">
        <div className="field">
          <label htmlFor="username">Username</label>
          <Input
            id="username"
            name="username"
            required
            minLength={3}
            maxLength={20}
            pattern="[A-Za-z0-9_]+"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            defaultValue={username ?? ""}
            aria-describedby="username-help"
          />
          <span id="username-help" className="hint">
            3 to 20 letters, numbers, or underscores.{" "}
            {username && host && (
              <>
                Your profile is at{" "}
                <span className="mono wrap-anywhere">
                  {host}
                  {profilePath(username)}
                </span>
                .
              </>
            )}
          </span>
        </div>
      </div>
      {problem && (
        <p role="alert" className="error">
          {problem}
        </p>
      )}
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        <Button type="submit" disabled={save.isPending}>
          {onWelcomed ? "Continue" : "Save"}
        </Button>
        {username && !onWelcomed && (
          <Link className="btn btn--soft" href={profilePath(username)}>
            View your profile
          </Link>
        )}
      </div>
    </form>
  );
}
