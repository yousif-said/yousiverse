"use client";

import type { RouterOutputs } from "@yousiverse/api";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ProfileForm } from "./profile-form";
import { SignOutButton } from "./sign-out-button";
import { SubscriptionTiles } from "./subscription-tiles";

type Props = {
  profile: RouterOutputs["profiles"]["me"];
  /** The streaming services to choose from. Null skips that step: the list could not be had. */
  services: RouterOutputs["subscriptions"]["services"];
};

/**
 * The two steps between signing up and the app: a name and a username, which every page needs,
 * then the streaming services they pay for, which can be skipped and is never asked again.
 */
export function WelcomeSteps({ profile, services }: Props) {
  const router = useRouter();
  const [named, setNamed] = useState(false);

  if (named && services) {
    return (
      <>
        <div>
          <h1 className="d2">Select your subscriptions</h1>
        </div>
        <SubscriptionTiles initialServices={services} settingUp />
        <div>
          <button type="button" className="btn btn--primary" onClick={() => router.refresh()}>
            Go to Yousiverse
          </button>
        </div>
      </>
    );
  }
  return (
    <>
      <div>
        <h1 className="d2">Who are you here?</h1>
        <p className="lede" style={{ marginTop: 10 }}>
          Your name and username go beside your reviews, lists, and clubs. You can change them
          later. Your email is never shown.
        </p>
      </div>
      <ProfileForm
        initialProfile={profile}
        host={null}
        onWelcomed={services ? () => setNamed(true) : () => router.refresh()}
      />
      <div className="welcome__out">
        <span className="hint">Not you?</span>
        <SignOutButton />
      </div>
    </>
  );
}
