import { useState } from "react";
import { KeyboardAvoidingView, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "@/components/button";
import { Field } from "@/components/field";
import { Text } from "@/components/text";
import { authClient } from "@/lib/auth-client";
import { API_URL } from "@/lib/config";
import { GUTTER } from "@/lib/theme";

const CODE_LENGTH = 6;

/**
 * Signing in by email: the email carries a link and a six-digit code, and the code is typed
 * here. The link is given the web app's address to land on, so it works on whatever device the
 * email is opened on, and the phone only ever asks for the code.
 */
export default function SignIn() {
  const [email, setEmail] = useState("");
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const send = async () => {
    const address = email.trim().toLowerCase();
    if (!address) return;
    setBusy(true);
    setProblem(null);
    const { error } = await authClient.signIn.magicLink({ email: address, callbackURL: API_URL });
    setBusy(false);
    if (error) {
      setProblem(
        error.status === 429
          ? "Too many emails were asked for. Wait a few minutes and try again."
          : "The email could not be sent. Check the address and try again.",
      );
      return;
    }
    setSentTo(address);
  };

  const enter = async () => {
    if (!sentTo) return;
    setBusy(true);
    setProblem(null);
    const { error } = await authClient.signIn.emailOtp({ email: sentTo, otp: code });
    setBusy(false);
    // Signed in, the root layout swaps this screen for the app by itself.
    if (error) setProblem("That code did not work. Check it, or send a new email.");
  };

  return (
    <SafeAreaView style={styles.screen}>
      <KeyboardAvoidingView behavior="padding" style={styles.screen}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.head}>
            <Text kind="label" tone="fg2">
              Yousiverse
            </Text>
            <Text kind="display" accessibilityRole="header">
              Everything you watch, play, and read.
            </Text>
          </View>

          {sentTo ? (
            <View style={styles.form}>
              <Text tone="fg2">Enter the code sent to {sentTo}.</Text>
              <Field
                label="Code"
                value={code}
                onChangeText={(text) => setCode(text.replace(/\D/g, "").slice(0, CODE_LENGTH))}
                keyboardType="number-pad"
                textContentType="oneTimeCode"
                autoComplete="one-time-code"
                autoFocus
                onSubmitEditing={enter}
              />
              <Button
                label="Sign in"
                kind="primary"
                busy={busy}
                disabled={code.length !== CODE_LENGTH}
                onPress={enter}
              />
              <Button
                label="Use a different email"
                disabled={busy}
                onPress={() => {
                  setSentTo(null);
                  setCode("");
                  setProblem(null);
                }}
              />
            </View>
          ) : (
            <View style={styles.form}>
              <Field
                label="Email"
                value={email}
                onChangeText={setEmail}
                placeholder="you@example.com"
                keyboardType="email-address"
                textContentType="emailAddress"
                autoComplete="email"
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="send"
                onSubmitEditing={send}
                hint="No password required."
              />
              <Button
                label="Email me a code"
                kind="primary"
                busy={busy}
                disabled={!email.trim()}
                onPress={send}
              />
            </View>
          )}
          {problem && (
            <Text kind="small" tone="warn" accessibilityRole="alert">
              {problem}
            </Text>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { flexGrow: 1, justifyContent: "center", padding: GUTTER, gap: 28 },
  head: { gap: 10 },
  form: { gap: 14 },
});
