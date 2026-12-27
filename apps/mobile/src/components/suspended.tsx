import * as WebBrowser from "expo-web-browser";
import { View } from "react-native";
import { API_URL } from "@/lib/config";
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
          A moderator suspended it. Nobody else can see your profile or anything you wrote, and you
          can't use the app.
        </Text>
        <Section title="Your data">
          <Text tone="fg2">
            It is still yours to keep or delete. Downloading it is done on the website, where you
            sign in with the same email.
          </Text>
        </Section>
        <Button
          label="Open the website"
          onPress={() => void WebBrowser.openBrowserAsync(`${API_URL}/suspended`)}
        />
        <SignOut />
        <DeleteAccount />
      </Screen>
    </View>
  );
}
