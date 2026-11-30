import type { Metadata } from "next";
import { getProfile, ProfileView } from "@/components/people/profile-view";
import { shownFrom } from "@/lib/profile";

type Props = PageProps<"/u/[username]/followers">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const profile = await getProfile((await params).username, "followers");
  return { title: `People who follow ${profile.name}` };
}

/** A profile with its followers listed under its header. */
export default async function FollowersPage({ params, searchParams }: Props) {
  const [{ username }, query] = await Promise.all([params, searchParams]);
  return (
    <ProfileView
      username={username}
      tab="library"
      people="followers"
      show={shownFrom(query.show)}
    />
  );
}
