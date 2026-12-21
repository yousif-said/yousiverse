import type { Metadata } from "next";
import { getProfile, ProfileView } from "@/components/people/profile-view";
import { isLibraryStatus } from "@/lib/library";
import { isMediaType } from "@/lib/media";
import { isProfilePeopleSide, isProfileSort, isProfileTab, shownFrom } from "@/lib/profile";

type Props = PageProps<"/u/[username]">;

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const [{ username }, { people }] = await Promise.all([params, searchParams]);
  const profile = await getProfile(username, isProfilePeopleSide(people) ? people : undefined);
  return { title: `${profile.name} (${profile.username})` };
}

export default async function ProfilePage({ params, searchParams }: Props) {
  const [{ username }, query] = await Promise.all([params, searchParams]);

  return (
    <ProfileView
      username={username}
      tab={isProfileTab(query.tab) ? query.tab : "library"}
      type={isMediaType(query.type) ? query.type : undefined}
      status={isLibraryStatus(query.status) ? query.status : undefined}
      sort={isProfileSort(query.sort) ? query.sort : "rating"}
      show={shownFrom(query.show)}
      asOthers={query.view === "others"}
      people={isProfilePeopleSide(query.people) ? query.people : undefined}
    />
  );
}
