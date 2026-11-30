import type { Metadata } from "next";
import { getProfile, ProfileView } from "@/components/people/profile-view";
import { shownFrom } from "@/lib/profile";

type Props = PageProps<"/u/[username]/following">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const profile = await getProfile((await params).username, "following");
  return { title: `People ${profile.name} follows` };
}

/** A profile with the people they follow listed under its header. */
export default async function FollowingPage({ params, searchParams }: Props) {
  const [{ username }, query] = await Promise.all([params, searchParams]);
  return (
    <ProfileView
      username={username}
      tab="library"
      people="following"
      show={shownFrom(query.show)}
    />
  );
}
