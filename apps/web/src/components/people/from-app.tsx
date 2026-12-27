"use client";

import { Button } from "@yousiverse/ui/components/button";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Notice } from "@/components/states/notice";
import { authClient } from "@/lib/auth-client";
import { safeRedirectPath } from "@/lib/redirect";

type Seen = { username: string | null; signedIn: boolean };
type State = { token: string; to: string; username: string | null };

/** Where the phone app sends someone, with a token after the "#", which no server is ever sent. */
export function FromApp() {
  const read = useRef(false);
  const [state, setState] = useState<State>();
  const [to, setTo] = useState("/");
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (read.current) return;
    read.current = true;
    const carried = new URLSearchParams(window.location.hash.slice(1));
    window.history.replaceState(null, "", window.location.pathname);
    const token = carried.get("token") ?? "";
    const next = safeRedirectPath(carried.get("to") ?? undefined);
    setTo(next);

    async function look() {
      const { data } = await authClient.$fetch<Seen>("/from-app/look", {
        method: "POST",
        body: { token },
      });
      if (!data) setFailed(true);
      else if (data.signedIn) window.location.replace(next);
      else setState({ token, to: next, username: data.username });
    }
    void look();
  }, []);

  async function goOn({ token, to: next }: State) {
    setBusy(true);
    const { error } = await authClient.$fetch("/from-app/finish", {
      method: "POST",
      body: { token },
    });
    if (error) setFailed(true);
    else window.location.replace(next);
  }

  if (failed) {
    return (
      <Notice
        title="This link no longer works"
        text="It works once, for two minutes. Open the page from the app again, or sign in here."
      >
        <Link className="btn btn--primary" href={`/sign-in?next=${encodeURIComponent(to)}`}>
          Sign in
        </Link>
      </Notice>
    );
  }
  if (!state) {
    return (
      <div className="page page--narrow" role="status">
        <p className="dim">Signing you in…</p>
      </div>
    );
  }
  return (
    <Notice
      title={state.username ? `Continue as @${state.username}` : "Continue to Yousiverse"}
      text="You came here from the Yousiverse app. If this isn't your account, close this page."
    >
      <Button type="button" disabled={busy} onClick={() => void goOn(state)}>
        Continue
      </Button>
    </Notice>
  );
}
