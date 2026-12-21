import { redirect } from "next/navigation";
import { getContext } from "@/trpc/server";

export async function getSession() {
  return (await getContext()).session;
}

export async function requireSession(returnTo: string) {
  const session = await getSession();
  if (!session) redirect(`/sign-in?next=${encodeURIComponent(returnTo)}`);
  return session;
}
