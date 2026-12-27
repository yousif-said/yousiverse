import { useQuery } from "@tanstack/react-query";
import * as WebBrowser from "expo-web-browser";
import { Share, StyleSheet } from "react-native";
import { Button } from "@/components/button";
import { DeleteAccount, SignOut } from "@/components/leaving-account";
import { Card, Row } from "@/components/row";
import { Screen } from "@/components/screen";
import { Section } from "@/components/section";
import { Text } from "@/components/text";
import { useTRPC } from "@/lib/api";
import { API_URL } from "@/lib/config";

const PAGES = [
  { label: "Lists", href: "/lists" },
  { label: "Clubs", href: "/clubs" },
  { label: "Calendar", href: "/calendar" },
] as const;

const WEB_LINKS = [
  { label: "Youniverses", path: "/youniverses" },
  { label: "Settings", path: "/settings" },
] as const;

const LEGAL_LINKS = [
  { label: "Privacy", path: "/privacy" },
  { label: "Terms", path: "/terms" },
] as const;

export default function You() {
  const trpc = useTRPC();
  const shell = useQuery(trpc.home.shell.queryOptions());

  const username = shell.data?.username;
  const share = () => Share.share({ url: `${API_URL}/u/${username}` }).catch(() => undefined);
  const openWeb = (path: string) => void WebBrowser.openBrowserAsync(`${API_URL}${path}`);

  return (
    <Screen title={shell.data?.name || "You"}>
      {username && (
        <Text kind="mono" tone="fg2">
          @{username}
        </Text>
      )}
      {username && <Button label="Share profile" onPress={share} />}
      <Card>
        {PAGES.map(({ label, href }) => (
          <Row key={href} name={label} end="›" href={href} />
        ))}
      </Card>
      <Section title="On the web">
        <Card>
          {WEB_LINKS.map(({ label, path }) => (
            <Row key={path} name={label} end="↗" onPress={() => openWeb(path)} />
          ))}
        </Card>
        <Text kind="small" tone="fg3" style={styles.hint}>
          The first time, sign in there with the same email
        </Text>
      </Section>
      <Section title="About">
        <Card>
          <Row name="Credits" end="›" href="/credits" />
          {LEGAL_LINKS.map(({ label, path }) => (
            <Row key={path} name={label} end="↗" onPress={() => openWeb(path)} />
          ))}
        </Card>
      </Section>
      <SignOut />
      <DeleteAccount />
    </Screen>
  );
}

const styles = StyleSheet.create({ hint: { marginTop: 8 } });
