import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Door } from "@/components/home/door";
import { previewOf, sharedPageInPath, titleInPath } from "@/lib/preview";
import { safeRedirectPath } from "@/lib/redirect";
import { getSession } from "@/lib/session";
import { getQueryClient, trpc } from "@/trpc/server";

/**
 * A link pasted into a chat lands here for anyone who is not signed in. A link to a title still
 * shows its name and artwork, which is the invitation to come in; a link to a club, profile,
 * list, or Youniverse says which of those it is, and nothing about it.
 */
export async function generateMetadata({ searchParams }: PageProps<"/sign-in">): Promise<Metadata> {
  const { next } = await searchParams;
  const path = safeRedirectPath(typeof next === "string" ? next : undefined);
  const shared = sharedPageInPath(path);
  if (shared) return { ...shared, ...previewOf(shared.title, shared.description, undefined) };

  const title = titleInPath(path);
  const stored = title
    ? await getQueryClient().fetchQuery(trpc.catalog.preview.queryOptions(title))
    : null;
  if (!stored) return { title: "Sign in" };
  return {
    title: stored.title,
    description: stored.overview,
    ...previewOf(stored.title, stored.overview, stored),
  };
}

/** The front door again, sending the visitor on to the page they were after once signed in. */
export default async function SignInPage({ searchParams }: PageProps<"/sign-in">) {
  const { next } = await searchParams;
  const redirectTo = safeRedirectPath(typeof next === "string" ? next : undefined);

  if (await getSession()) redirect(redirectTo);

  return <Door redirectTo={redirectTo} />;
}
