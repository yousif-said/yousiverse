import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { formatAverage } from "@yousiverse/api/words";
import { useLocalSearchParams, useRouter } from "expo-router";
import { StyleSheet, View } from "react-native";
import { Button } from "@/components/button";
import { Card, Row } from "@/components/row";
import { Screen } from "@/components/screen";
import { Section } from "@/components/section";
import { LoadingOrFailed } from "@/components/states";
import { Text } from "@/components/text";
import { TitleRow } from "@/components/title-row";
import { useTRPC } from "@/lib/api";
import { counted } from "@/lib/titles";

export default function ClubScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const trpc = useTRPC();
  const router = useRouter();
  const queryClient = useQueryClient();
  const club = useQuery(trpc.clubs.get.queryOptions({ id }));
  const inside = Boolean(club.data && (club.data.isMember || club.data.access === "public"));
  const discussions = useQuery(
    trpc.discussions.list.queryOptions({ clubId: id }, { enabled: inside }),
  );
  const picks = useQuery(trpc.clubs.picks.queryOptions({ id }, { enabled: inside }));
  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries(trpc.clubs.pathFilter()),
      queryClient.invalidateQueries(trpc.discussions.pathFilter()),
      queryClient.invalidateQueries(trpc.home.shell.queryFilter()),
    ]);
  const join = useMutation(trpc.clubs.join.mutationOptions({ onSuccess: refresh }));
  const decline = useMutation(
    trpc.clubs.declineInvitation.mutationOptions({
      onSuccess: () => {
        void refresh();
        router.back();
      },
    }),
  );

  if (!club.data) return <LoadingOrFailed query={club} what="this club" />;
  const { name, description, memberCount, access, invitation, canJoin, members } = club.data;
  const answering = join.isPending || decline.isPending;
  const current = picks.data?.find((pick) => pick.isCurrent);
  const others = picks.data?.filter((pick) => !pick.isCurrent) ?? [];
  const clubAverage = (pick: NonNullable<typeof current>) =>
    pick.clubRating ? `Club average ${formatAverage(pick.clubRating.average)}` : null;

  return (
    <Screen title={name} pushed onRefresh={refresh}>
      <Text kind="mono" tone="fg2">
        {counted(memberCount, "member")} · {access === "public" ? "Public" : "Invite only"}
      </Text>
      {description && <Text tone="fg2">{description}</Text>}
      {canJoin && (
        <View style={styles.answer}>
          {invitation && (
            <Text tone="fg2">
              {invitation.by ? `Invited by @${invitation.by}` : "You're invited"}
            </Text>
          )}
          <Button
            label={invitation ? "Accept" : "Join"}
            accessibilityLabel={invitation ? `Accept the invitation to ${name}` : `Join ${name}`}
            kind="primary"
            busy={join.isPending}
            disabled={answering}
            onPress={() => join.mutate({ id })}
          />
          {invitation && (
            <Button
              label="Decline"
              accessibilityLabel={`Decline the invitation to ${name}`}
              busy={decline.isPending}
              disabled={answering}
              onPress={() => decline.mutate({ id })}
            />
          )}
          {(join.isError || decline.isError) && (
            <Text kind="small" tone="warn" accessibilityRole="alert">
              {join.isError ? "Couldn't join. Try again." : "Couldn't decline. Try again."}
            </Text>
          )}
        </View>
      )}
      {!inside && <Text tone="fg2">Join this club to see its picks, discussions, and members</Text>}
      {inside && (!discussions.data || !picks.data) && (
        <LoadingOrFailed
          query={discussions.isError ? discussions : picks}
          what="this club's picks and discussions"
        />
      )}
      {current && (
        <Section title="Current pick">
          <TitleRow title={current} note={clubAverage(current)} figures />
        </Section>
      )}
      {discussions.data && (
        <Section title="Discussions" count={discussions.data.length}>
          {discussions.data.length === 0 ? (
            <Text tone="fg2">No discussions yet</Text>
          ) : (
            <Card>
              {discussions.data.map((thread) => (
                <Row
                  key={thread.id}
                  name={thread.title}
                  sub={[
                    thread.author ? `@${thread.author}` : "A Yousiverse member",
                    counted(thread.replyCount + 1, "post"),
                  ].join(" · ")}
                  end="›"
                  href={{
                    pathname: "/clubs/[id]/discussions/[threadId]",
                    params: { id, threadId: thread.id },
                  }}
                />
              ))}
            </Card>
          )}
        </Section>
      )}
      {others.length > 0 && (
        <Section title="Club picks" count={others.length}>
          {others.map((pick) => (
            <TitleRow key={pick.mediaId} title={pick} note={clubAverage(pick)} figures />
          ))}
        </Section>
      )}
      {members.length > 0 && (
        <Section title="Members" count={memberCount}>
          <Card>
            {members.map((member) => (
              <Row
                key={member.username}
                name={member.name}
                sub={[
                  `@${member.username}`,
                  member.isViewer && "You",
                  member.username === club.data.owner && "Admin",
                ]
                  .filter(Boolean)
                  .join(" · ")}
              />
            ))}
          </Card>
        </Section>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({ answer: { gap: 10 } });
