"use client";

import { useRouter } from "next/navigation";
import { Icon } from "@/components/ui/icon";

export function SignOutButton() {
  const router = useRouter();

  async function signOut() {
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
