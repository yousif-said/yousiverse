import { useQuery } from "@tanstack/react-query";
import { NativeTabs } from "expo-router/native-tabs";
import { useTRPC } from "@/lib/api";
import { useTheme } from "@/lib/theme";

/** The tab bar is the system's own, in the interface's ink: color belongs to the artwork. */
export default function TabsLayout() {
  const theme = useTheme();
  const trpc = useTRPC();
  // Already asked for by the layout above, so this reads its answer.
  const { data: shell } = useQuery(trpc.home.shell.queryOptions());
  const waiting = shell
    ? shell.alertsCameThrough +
      shell.newFollowers +
      shell.clubInvitations +
      shell.newClubPosts +
      shell.newRecommendations +
      shell.newReplies
    : 0;
  return (
    <NativeTabs tintColor={theme.fg} labelStyle={{ color: theme.fg }}>
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>Home</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: "house", selected: "house.fill" }} />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="library">
        <NativeTabs.Trigger.Label>Library</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          sf={{ default: "books.vertical", selected: "books.vertical.fill" }}
        />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="notifications">
        <NativeTabs.Trigger.Label>Notifications</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: "bell", selected: "bell.fill" }} />
        {waiting > 0 && <NativeTabs.Trigger.Badge>{String(waiting)}</NativeTabs.Trigger.Badge>}
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="you">
        <NativeTabs.Trigger.Label>You</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: "person", selected: "person.fill" }} />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="search" role="search">
        <NativeTabs.Trigger.Label>Search</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
