"use client";

import { useRouter } from "next/navigation";
import { Icon } from "@/components/ui/icon";

/** Signs the person out and takes them to the front door. */
export function SignOutButton() {
  const router = useRouter();

  async function signOut() {
    // The auth client is loaded only when it is needed, not with every page.
    const { authClient } = await import("@/lib/auth-client");
    await authClient.signOut();
    router.push("/");
    router.refresh();
  }

  return (
    <button type="button" className="btn btn--soft" onClick={signOut}>
      <Icon name="logout" />
      Sign out
    </button>
  );
}
