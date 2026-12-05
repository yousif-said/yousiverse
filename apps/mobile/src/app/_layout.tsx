import { Fraunces_500Medium } from "@expo-google-fonts/fraunces/500Medium";
import { GeistMono_400Regular } from "@expo-google-fonts/geist-mono/400Regular";
import { HankenGrotesk_400Regular } from "@expo-google-fonts/hanken-grotesk/400Regular";
import { HankenGrotesk_500Medium } from "@expo-google-fonts/hanken-grotesk/500Medium";
import { HankenGrotesk_700Bold } from "@expo-google-fonts/hanken-grotesk/700Bold";
import { useFonts } from "expo-font";
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useColorScheme } from "react-native";
import { ApiProvider } from "@/lib/api";
import { authClient } from "@/lib/auth-client";
import { useTheme } from "@/lib/theme";

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded, fontsFailed] = useFonts({
    Fraunces_500Medium,
    GeistMono_400Regular,
    HankenGrotesk_400Regular,
    HankenGrotesk_500Medium,
    HankenGrotesk_700Bold,
  });
  const session = authClient.useSession();
  const scheme = useColorScheme();
  const theme = useTheme();

  // The splash stays up until it is known who is here, so no screen flashes past first. If the
  // fonts cannot be read the app still opens, in the system's own.
  const ready = (fontsLoaded || fontsFailed) && !session.isPending;
  if (!ready) return null;
  SplashScreen.hide();

  const signedIn = Boolean(session.data);
  const base = scheme === "light" ? DefaultTheme : DarkTheme;
  return (
    <ThemeProvider
      value={{
        ...base,
        colors: {
          ...base.colors,
          background: theme.bg,
          card: theme.bg,
          text: theme.fg,
          border: theme.line,
        },
      }}
    >
      <ApiProvider>
        <StatusBar style="auto" />
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Protected guard={signedIn}>
            <Stack.Screen name="(app)" />
          </Stack.Protected>
          <Stack.Protected guard={!signedIn}>
            <Stack.Screen name="sign-in" />
          </Stack.Protected>
        </Stack>
      </ApiProvider>
    </ThemeProvider>
  );
}
