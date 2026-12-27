"use client";

import type { RouterOutputs } from "@yousiverse/api";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { WelcomePicture } from "./picture-picker";
import { ProfileForm } from "./profile-form";
import { SignOutButton } from "./sign-out-button";
import { SubscriptionTiles } from "./subscription-tiles";

type Props = {
  profile: RouterOutputs["profiles"]["me"];
  services: RouterOutputs["subscriptions"]["services"];
};

export function WelcomeSteps({ profile, services }: Props) {
  const router = useRouter();
  const [saved, setSaved] = useState<{ username: string; name: string }>();
  const [pictured, setPictured] = useState(false);

  if (saved && !pictured) {
    return (
      <WelcomePicture
        me={{ ...profile, ...saved }}
        onDone={services ? () => setPictured(true) : () => router.refresh()}
      />
    );
  }
  if (saved && services) {
    return (
      <>
        <h1 className="d2">Select your subscriptions</h1>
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
      <h1 className="d2">Who are you here?</h1>
      <ProfileForm initialProfile={profile} host={null} onWelcomed={setSaved} />
      <SignOutButton />
    </>
  );
}
