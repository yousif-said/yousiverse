import { useQuery } from "@tanstack/react-query";
import type { RouterOutputs } from "@yousiverse/api";
import { Card, Row } from "@/components/row";
import { Screen } from "@/components/screen";
import { Section } from "@/components/section";
import { Empty, Failed, Loading } from "@/components/states";
import { useTRPC } from "@/lib/api";
import { counted } from "@/lib/titles";

type List = RouterOutputs["lists"]["mine"][number];

function Lists({ lists }: { lists: (List & { owner?: string })[] }) {
  return (
    <Card>
      {lists.map((list) => (
        <Row
          key={list.id}
          name={list.name}
          sub={[counted(list.itemCount, "title"), list.owner && `@${list.owner}`]
            .filter(Boolean)
            .join(" · ")}
          end="›"
          href={{ pathname: "/lists/[id]", params: { id: list.id } }}
        />
      ))}
    </Card>
  );
}

export default function ListsScreen() {
  const trpc = useTRPC();
  const mine = useQuery(trpc.lists.mine.queryOptions());
  const followed = useQuery(trpc.lists.fromFollowing.queryOptions());
  if (mine.isPending || followed.isPending) return <Loading />;
  if (mine.isError || followed.isError) {
    return (
      <Failed
        message="Couldn't load lists"
        onRetry={() => void Promise.all([mine.refetch(), followed.refetch()])}
      />
    );
  }
  return (
    <Screen
      title="Lists"
      pushed
      onRefresh={() => Promise.all([mine.refetch(), followed.refetch()])}
    >
      {mine.data.length === 0 ? <Empty title="No lists yet" /> : <Lists lists={mine.data} />}
      {followed.data.length > 0 && (
        <Section title="From users you follow">
          <Lists lists={followed.data} />
        </Section>
      )}
    </Screen>
  );
}
