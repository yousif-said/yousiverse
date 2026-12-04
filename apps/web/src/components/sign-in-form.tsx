"use client";

import type { SignInMethods } from "@yousiverse/auth";
import { cn } from "cn";
import { useEffect, useState } from "react";
import { authClient } from "@/lib/auth-client";

type Props = { methods: SignInMethods; redirectTo: string };

/** How long "Send again" stays off after a link goes out, so one slow email is not asked for twice. */
const SEND_AGAIN_WAIT_SECONDS = 30;

/** Google's own "G", in its own colors as its sign-in guidelines ask. */
function GoogleMark() {
  return (
    <span className="gmark">
      <svg viewBox="0 0 18 18" width="18" height="18" aria-hidden="true">
        <path
          fill="#4285F4"
          d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92c1.7-1.57 2.68-3.88 2.68-6.62z"
        />
        <path
          fill="#34A853"
          d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.8.54-1.84.86-3.04.86-2.34 0-4.32-1.58-5.03-3.7H.96v2.33A9 9 0 0 0 9 18z"
        />
        <path
          fill="#FBBC05"
          d="M3.97 10.72a5.41 5.41 0 0 1 0-3.44V4.95H.96a9 9 0 0 0 0 8.1l3.01-2.33z"
        />
        <path
          fill="#EA4335"
          d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.58C13.46.89 11.43 0 9 0A9 9 0 0 0 .96 4.95l3.01 2.33C4.68 5.16 6.66 3.58 9 3.58z"
        />
      </svg>
    </span>
  );
}

/**
 * The front door's sign-in panel: Google where it is set up, and a sign-in email. Once it is sent
 * the panel becomes "Check your email", so it cannot be asked for twice by accident, with a field
 * for the email's code, which signs in here even if the email was opened on another device.
 */
export function SignInForm({ methods, redirectTo }: Props) {
  const [sentTo, setSentTo] = useState<string>();
  const [isSending, setIsSending] = useState(false);
  const [isCheckingCode, setIsCheckingCode] = useState(false);
  const [secondsUntilSendAgain, setSecondsUntilSendAgain] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string>();

  useEffect(() => {
    if (secondsUntilSendAgain === 0) return;
    const timer = setTimeout(() => setSecondsUntilSendAgain((seconds) => seconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [secondsUntilSendAgain]);

  async function signInWithGoogle() {
    setErrorMessage(undefined);
    const { error } = await authClient.signIn.social({
      provider: "google",
      callbackURL: redirectTo,
    });
    if (error) setErrorMessage(error.message ?? "Could not reach Google. Try again.");
  }

  async function sendSignInLink(email: string) {
    setErrorMessage(undefined);
    setIsSending(true);
    const { error } = await authClient.signIn.magicLink({ email, callbackURL: redirectTo });
    setIsSending(false);
    if (error) {
      setErrorMessage(error.message ?? "Could not send the sign-in link. Try again.");
      return;
    }
    setSentTo(email);
    setSecondsUntilSendAgain(SEND_AGAIN_WAIT_SECONDS);
  }

  async function signInWithCode(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!sentTo) return;
    const code = String(new FormData(event.currentTarget).get("code")).replace(/\D/g, "");
    setErrorMessage(undefined);
    setIsCheckingCode(true);
    const { error } = await authClient.signIn.emailOtp({ email: sentTo, otp: code });
    if (error) {
      setIsCheckingCode(false);
      setErrorMessage("That code did not work. Check it, or send a new email.");
      return;
    }
    // A full load, so every part of the page sees the new session.
    window.location.assign(redirectTo);
  }

  function submitEmail(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void sendSignInLink(String(new FormData(event.currentTarget).get("email")));
  }

  function changeEmail() {
    setErrorMessage(undefined);
    setSentTo(undefined);
  }

  const error = errorMessage && (
    <p className="error" role="alert">
      {errorMessage}
    </p>
  );

  if (sentTo) {
    return (
      <div className="sent">
        <div className="sent__what" role="status">
          <h2 className="d3">Check your email</h2>
          <p className="dim">
            We sent a sign-in link and a code to{" "}
            <b className="break-words" style={{ color: "var(--fg)" }}>
              {sentTo}
            </b>
            . Each works once, for the next {methods.linkMinutes} minutes.
          </p>
          {methods.linkIsPrinted && (
            <p className="hint">
              Development only: nothing was emailed. The link and the code are in the terminal
              running the dev server.
            </p>
          )}
        </div>
        <form key="code" className="door__form" onSubmit={signInWithCode}>
          <label className="sr-only" htmlFor="sign-in-code">
            Code from the email
          </label>
          <input
            className="input"
            id="sign-in-code"
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            placeholder="6-digit code"
            maxLength={12}
            required
          />
          <button className="btn btn--primary" type="submit" disabled={isCheckingCode}>
            {isCheckingCode ? "Signing in…" : "Sign in with code"}
          </button>
        </form>
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            className="btn btn--soft"
            disabled={isSending || secondsUntilSendAgain > 0}
            onClick={() => sendSignInLink(sentTo)}
          >
            {isSending
              ? "Sending…"
              : secondsUntilSendAgain > 0
                ? `Send again in ${secondsUntilSendAgain}s`
                : "Send again"}
          </button>
        </div>
        <button type="button" className="hint link self-start" onClick={changeEmail}>
          Use a different email
        </button>
        {error}
      </div>
    );
  }

  return (
    <div className="door__cta">
      {methods.google && (
        <>
          <button type="button" className="btn btn--primary btn--lg" onClick={signInWithGoogle}>
            <GoogleMark />
            Continue with Google
          </button>
          <div className="door__or">or</div>
        </>
      )}
      <form key="email" className="door__form" onSubmit={submitEmail}>
        <label className="sr-only" htmlFor="email">
          Email
        </label>
        <input
          className="input"
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          required
        />
        {/* With no Google button above it, the link is the one thing to do here. */}
        <button
          className={cn("btn btn--lg", methods.google ? "btn--soft" : "btn--primary")}
          type="submit"
          disabled={isSending}
        >
          {isSending ? "Sending…" : "Send sign-in link"}
        </button>
      </form>
      <p className="hint">
        {methods.linkIsPrinted
          ? "Development only: the link prints in the terminal instead of being emailed."
          : "No password. The first link creates your account."}
      </p>
      {error}
    </div>
  );
}
