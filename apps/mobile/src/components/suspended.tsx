import { View } from "react-native";
import { openWebSignedIn } from "@/lib/open-web";
import { useTheme } from "@/lib/theme";
import { Button } from "./button";
import { DeleteAccount, SignOut } from "./leaving-account";
import { Screen } from "./screen";
import { Section } from "./section";
import { Text } from "./text";

export function Suspended({ onRefresh }: { onRefresh: () => Promise<unknown> }) {
  const theme = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <Screen title="Your account is suspended" onRefresh={onRefresh}>
        <Text tone="fg2">
          You can't use the app, and nobody else can see your profile or anything you wrote.
        </Text>
        <Section title="Your data">
          <Text tone="fg2">
            You can delete your account here, or download your data on the website.
          </Text>
        </Section>
        <Button label="Open the website" onPress={() => void openWebSignedIn("/suspended")} />
        <SignOut />
        <DeleteAccount />
      </Screen>
    </View>
  );
}
