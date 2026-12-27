import { useQuery } from "@tanstack/react-query";
import { statusLabel } from "@yousiverse/api/words";
import { useLocalSearchParams } from "expo-router";
import { View } from "react-native";
import { Screen } from "@/components/screen";
import { Empty, LoadingOrFailed } from "@/components/states";
import { Text } from "@/components/text";
import { TitleRow } from "@/components/title-row";
import { useTRPC } from "@/lib/api";

export default function CreatorScreen() {
  const { kind, id } = useLocalSearchParams<{ kind: string; id: string }>();
  if (kind !== "person" && kind !== "author") return <Empty title="Not found" />;
  return <Creator kind={kind} id={id} />;
}

function Creator({ kind, id }: { kind: "person" | "author"; id: string }) {
  const trpc = useTRPC();
  const creator = useQuery(trpc.creators.get.queryOptions({ kind, id }));
  if (!creator.data) return <LoadingOrFailed query={creator} what="this creator" />;
  const { name, knownFor, credits } = creator.data;
  return (
    <Screen title={name} pushed onRefresh={creator.refetch}>
      <Text kind="mono" tone="fg2">
        {kind === "author" ? "Author" : (knownFor ?? "Creator")}
      </Text>
      <View>
        {credits.map((title) => (
          <TitleRow
            key={`${title.type}:${title.providerId}`}
            title={title}
            note={title.status && statusLabel(title.status, title.type)}
          />
        ))}
      </View>
    </Screen>
  );
}
