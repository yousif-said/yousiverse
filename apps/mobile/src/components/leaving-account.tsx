import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useTRPC } from "@/lib/api";
import { authClient } from "@/lib/auth-client";
import { clearActivePushToken, getActivePushToken } from "@/lib/push";
import { Button } from "./button";
import { Field } from "./field";
import { Sheet } from "./sheet";
import { Text } from "./text";

const CONFIRM_WORD = "delete";

export function SignOut() {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const unregisterPush = useMutation(trpc.push.unregister.mutationOptions());
  const [leaving, setLeaving] = useState(false);
  const [failed, setFailed] = useState(false);

  async function signOut() {
    setLeaving(true);
    setFailed(false);
    const token = getActivePushToken();
    if (token) {
      await unregisterPush
        .mutateAsync({ token })
        .catch((error) => console.warn("Couldn't turn off push for this phone.", error));
      clearActivePushToken();
    }
    const { error } = await authClient.signOut();
    setLeaving(false);
    if (error) setFailed(true);
    else queryClient.clear();
  }

  return (
    <>
      <Button label="Sign out" busy={leaving} onPress={signOut} />
      {failed && (
        <Text kind="small" tone="warn" accessibilityRole="alert">
          Couldn't sign out. Try again.
        </Text>
      )}
    </>
  );
}

export function DeleteAccount() {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const remove = useMutation(
    trpc.profiles.deleteAccount.mutationOptions({
      onSuccess: async () => {
        clearActivePushToken();
        setOpen(false);
        await authClient.signOut();
        queryClient.clear();
      },
    }),
  );

  return (
    <>
      <Pressable
        accessibilityRole="button"
        onPress={() => {
          setTyped("");
          remove.reset();
          setOpen(true);
        }}
        style={styles.danger}
      >
        <Text kind="small" tone="warn">
          Delete account
        </Text>
      </Pressable>
      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title="Delete your account?"
        description="This permanently deletes your library, ratings, reviews, lists, alerts, and follows. This can't be undone."
      >
        <Field
          label={`Type “${CONFIRM_WORD}” to confirm`}
          value={typed}
          onChangeText={setTyped}
          autoCapitalize="none"
          autoCorrect={false}
        />
        {remove.isError && (
          <Text kind="small" tone="warn" accessibilityRole="alert">
            Couldn't delete your account. Try again.
          </Text>
        )}
        <View style={styles.ends}>
          <Button label="Cancel" onPress={() => setOpen(false)} />
          <Button
            label="Delete"
            kind="primary"
            busy={remove.isPending}
            disabled={typed.trim().toLowerCase() !== CONFIRM_WORD}
            onPress={() => remove.mutate()}
          />
        </View>
      </Sheet>
    </>
  );
}

const styles = StyleSheet.create({
  danger: { alignSelf: "center", paddingVertical: 14, paddingHorizontal: 12 },
  ends: { flexDirection: "row", justifyContent: "flex-end", gap: 10 },
});
