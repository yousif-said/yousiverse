import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Dashboard } from "@/components/home/dashboard";
import { Door } from "@/components/home/door";
import { HomeSkeleton } from "@/components/states/page-skeletons";
import { getSession, isSuspended } from "@/lib/session";

export async function generateMetadata(): Promise<Metadata> {
  return (await getSession()) ? { title: { absolute: "Home · Yousiverse" } } : {};
}

export default async function HomePage() {
  const session = await getSession();
  if (!session) return <Door redirectTo="/" />;
  if (await isSuspended()) redirect("/suspended");
  return (
    <Suspense fallback={<HomeSkeleton />}>
      <Dashboard name={session.user.name} />
    </Suspense>
  );
}
