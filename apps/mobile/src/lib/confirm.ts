import type { Question } from "@yousiverse/api/words";
import { Alert } from "react-native";

export function confirmAction({ title, body, confirm }: Question): Promise<boolean> {
  return new Promise((resolve) => {
    Alert.alert(title, body, [
      { text: "Cancel", style: "cancel", onPress: () => resolve(false) },
      { text: confirm, style: "destructive", onPress: () => resolve(true) },
    ]);
  });
}
