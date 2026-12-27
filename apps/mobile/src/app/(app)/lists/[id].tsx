import { useQuery } from "@tanstack/react-query";
import { useLocalSearchParams } from "expo-router";
import { View } from "react-native";
import { Screen } from "@/components/screen";
import { Empty, LoadingOrFailed } from "@/components/states";
import { Text } from "@/components/text";
import { TitleRow } from "@/components/title-row";
import { useTRPC } from "@/lib/api";
import { counted } from "@/lib/titles";

export default function ListScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const trpc = useTRPC();
  const list = useQuery(trpc.lists.get.queryOptions({ id }));
  if (!list.data) return <LoadingOrFailed query={list} what="this list" />;
  const { name, description, items, isOwner, owner } = list.data;
  return (
    <Screen title={name} pushed onRefresh={list.refetch}>
      <Text kind="mono" tone="fg2">
        {[counted(items.length, "title"), isOwner ? "Your list" : owner && `@${owner}`]
          .filter(Boolean)
          .join(" · ")}
      </Text>
      {description && <Text tone="fg2">{description}</Text>}
      {items.length === 0 ? (
        <Empty title="This list is empty" />
      ) : (
        <View>
          {items.map((title) => (
            <TitleRow key={title.mediaId} title={title} />
          ))}
        </View>
      )}
    </Screen>
  );
}
