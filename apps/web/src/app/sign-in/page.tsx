import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Door } from "@/components/home/door";
import { previewOf, titleInPath } from "@/lib/preview";
import { safeRedirectPath } from "@/lib/redirect";
import { getSession } from "@/lib/session";
import { getQueryClient, trpc } from "@/trpc/server";

/**
 * A link to a title, pasted into a chat, lands here for anyone who is not signed in. The chat's
 * preview still shows the title's name and artwork, which is the invitation to come in.
 */
export async function generateMetadata({ searchParams }: PageProps<"/sign-in">): Promise<Metadata> {
  const { next } = await searchParams;
  const title = titleInPath(safeRedirectPath(typeof next === "string" ? next : undefined));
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
