import { useQuery } from "@tanstack/react-query";
import { Card, Row } from "@/components/row";
import { Screen } from "@/components/screen";
import { Empty, LoadingOrFailed } from "@/components/states";
import { useTRPC } from "@/lib/api";
import { counted } from "@/lib/titles";

export default function ClubsScreen() {
  const trpc = useTRPC();
  const clubs = useQuery(trpc.clubs.mine.queryOptions());
  if (!clubs.data) return <LoadingOrFailed query={clubs} what="your clubs" />;
  return (
    <Screen title="Clubs" pushed onRefresh={clubs.refetch}>
      {clubs.data.length === 0 ? (
        <Empty title="No clubs yet" />
      ) : (
        <Card>
          {clubs.data.map((club) => (
            <Row
              key={club.id}
              name={club.name}
              sub={[
                counted(club.memberCount, "member"),
                club.currentPick && `Current pick: ${club.currentPick}`,
              ]
                .filter(Boolean)
                .join(" · ")}
              end="›"
              href={{ pathname: "/clubs/[id]", params: { id: club.id } }}
            />
          ))}
        </Card>
      )}
    </Screen>
  );
}
