import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Share } from "react-native";
import { Button } from "@/components/button";
import { Screen } from "@/components/screen";
import { Text } from "@/components/text";
import { useTRPC } from "@/lib/api";
import { authClient } from "@/lib/auth-client";
import { API_URL } from "@/lib/config";

/** Who is signed in, and the way out. */
export default function You() {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const shell = useQuery(trpc.home.shell.queryOptions());
  const [leaving, setLeaving] = useState(false);
  const [problem, setProblem] = useState(false);

  const username = shell.data?.username;
  // Closing the share sheet without sending is not a failure, and iOS shows its own errors.
  const share = () => Share.share({ url: `${API_URL}/u/${username}` }).catch(() => undefined);

  const signOut = async () => {
    setLeaving(true);
    setProblem(false);
    const { error } = await authClient.signOut();
    setLeaving(false);
    if (error) {
      setProblem(true);
      return;
    }
    // Nothing the last person loaded may be shown to the next one.
    queryClient.clear();
  };

  return (
    <Screen title={shell.data?.name || "You"}>
      {username && (
        <Text kind="mono" tone="fg2">
          @{username}
        </Text>
      )}
      {username && <Button label="Share profile" onPress={share} />}
      <Text tone="fg2">Lists, clubs, Youniverses, and settings are on the web for now.</Text>
      <Button label="Sign out" busy={leaving} onPress={signOut} />
      {problem && (
        <Text kind="small" tone="warn" accessibilityRole="alert">
          Could not sign out. Try again.
        </Text>
      )}
    </Screen>
  );
}
