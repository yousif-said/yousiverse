import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { KeyboardAvoidingView, ScrollView, StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "@/components/button";
import { Field } from "@/components/field";
import { Text } from "@/components/text";
import { messageOf, useTRPC } from "@/lib/api";
import { GUTTER } from "@/lib/theme";

/** The welcome step: a first name and a username, before anything else is shown. */
export default function Welcome() {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [username, setUsername] = useState("");

  const save = useMutation(
    trpc.profiles.save.mutationOptions({
      // The layout above shows the app once the shell says setup is done.
      onSuccess: () => queryClient.invalidateQueries({ queryKey: trpc.home.shell.queryKey() }),
    }),
  );

  return (
    <SafeAreaView style={styles.screen}>
      <KeyboardAvoidingView behavior="padding" style={styles.screen}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text kind="display" accessibilityRole="header">
            Who are you here?
          </Text>
          <Field
            label="First name"
            value={firstName}
            onChangeText={setFirstName}
            textContentType="givenName"
            autoComplete="given-name"
          />
          <Field
            label="Last name (optional)"
            value={lastName}
            onChangeText={setLastName}
            textContentType="familyName"
            autoComplete="family-name"
          />
          <Field
            label="Username"
            value={username}
            onChangeText={(text) => setUsername(text.toLowerCase())}
            autoCapitalize="none"
            autoCorrect={false}
            hint="3 to 20 letters, numbers, or underscores."
          />
          {save.isError && (
            <Text kind="small" tone="warn" accessibilityRole="alert">
              {messageOf(save.error, "Check the username and try again.")}
            </Text>
          )}
          <Button
            label="Continue"
            kind="primary"
            busy={save.isPending}
            disabled={!firstName.trim() || !username.trim()}
            onPress={() =>
              save.mutate({
                firstName: firstName.trim(),
                lastName: lastName.trim() || undefined,
                username: username.trim(),
              })
            }
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { flexGrow: 1, justifyContent: "center", padding: GUTTER, gap: 16 },
});
