"use client";

import { Input } from "@yousiverse/ui/components/input";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";

/**
 * Changes the email a person signs in with. A link goes to the new address, and nothing
 * changes until they open it.
 */
export function ChangeEmail({ current }: { current: string }) {
  const [sentTo, setSentTo] = useState<string>();
  const [problem, setProblem] = useState<string>();
  const [isSending, setIsSending] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const newEmail = String(new FormData(event.currentTarget).get("newEmail")).trim();
    setProblem(undefined);
    if (newEmail.toLowerCase() === current.toLowerCase()) {
      setProblem("That is already your email.");
      return;
    }
    setIsSending(true);
    const { error } = await authClient.changeEmail({ newEmail, callbackURL: "/settings/sign-in" });
    setIsSending(false);
    if (error) {
      setProblem(error.message ?? "The email could not be sent. Try again in a little while.");
      return;
    }
    setSentTo(newEmail);
  }

  if (sentTo) {
    return (
      <p className="note" role="status">
        <span>
          Check <b className="wrap-anywhere">{sentTo}</b> for a link. Your email changes when you
          open it. If someone already uses that address here, no email is sent.
        </span>
      </p>
    );
  }
  return (
    <form onSubmit={submit} className="field" style={{ maxWidth: 420 }}>
      <label htmlFor="new-email">Change your email</label>
      <div style={{ display: "flex", gap: 10 }}>
        <Input
          id="new-email"
          name="newEmail"
          type="email"
          required
          autoComplete="email"
          placeholder="Your new address"
        />
        <button type="submit" className="btn btn--soft" disabled={isSending}>
          Send link
        </button>
      </div>
      {problem && (
        <span className="error" role="alert">
          {problem}
        </span>
      )}
    </form>
  );
}
