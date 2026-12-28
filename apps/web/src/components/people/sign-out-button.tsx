"use client";

import { Icon } from "@/components/ui/icon";
import { signOut } from "@/lib/sign-out";

export function SignOutButton() {
  return (
    <button type="button" className="btn btn--soft" onClick={signOut}>
      <Icon name="logout" />
      Sign out
    </button>
  );
}
