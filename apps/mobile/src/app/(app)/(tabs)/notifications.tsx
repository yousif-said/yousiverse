import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { Linking, Pressable, StyleSheet, View } from "react-native";
import { Button } from "@/components/button";
import { Screen } from "@/components/screen";
import { Section } from "@/components/section";
import { Empty, Failed, Loading } from "@/components/states";
import { Text } from "@/components/text";
import { TitleRow } from "@/components/title-row";
import { useTRPC } from "@/lib/api";
import { API_URL } from "@/lib/config";
import { useTheme } from "@/lib/theme";

/** A plain row: a name, a line under it, and at most one thing to press. */
function Row({ name, sub, children }: { name: string; sub: string; children?: React.ReactNode }) {
  const theme = useTheme();
  return (
    <View style={[styles.row, { borderColor: theme.line }]}>
      <View style={styles.words}>
        <Text kind="title">{name}</Text>
        <Text kind="small" tone="fg2">
          {sub}
        </Text>
      </View>
      {children}
    </View>
  );
}

/**
 * What is waiting for the person: alerts that came through, who followed them, what their clubs
 * are saying and have moved on to, what friends recommended, and replies to their reviews.
 * Showing it clears the counts, as the web's page does.
 */
export default function Notifications() {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const alerts = useQuery(trpc.alerts.mine.queryOptions());
  const followers = useQuery(trpc.follows.news.queryOptions());
  const invitations = useQuery(trpc.clubs.invitations.queryOptions());
  const discussions = useQuery(trpc.discussions.news.queryOptions());
  const picks = useQuery(trpc.clubs.pickNews.queryOptions());
  const recommended = useQuery(trpc.recommend.received.queryOptions());
  const replies = useQuery(trpc.reviews.replyNews.queryOptions());
  const all = [alerts, followers, invitations, discussions, picks, recommended, replies];

  const clearCount = () => queryClient.invalidateQueries({ queryKey: trpc.home.shell.queryKey() });
  const follow = useMutation(
    trpc.follows.follow.mutationOptions({
      onSuccess: () => queryClient.invalidateQueries({ queryKey: trpc.follows.news.queryKey() }),
    }),
  );
  const { mutate: seenAlerts } = useMutation(
    trpc.alerts.markSeen.mutationOptions({ onSuccess: clearCount }),
  );
  const { mutate: seenFollowers } = useMutation(
    trpc.follows.markSeen.mutationOptions({ onSuccess: clearCount }),
  );
  const { mutate: seenClubs } = useMutation(
    trpc.discussions.markSeen.mutationOptions({ onSuccess: clearCount }),
  );

  const { mutate: seenRecommended } = useMutation(
    trpc.recommend.markSeen.mutationOptions({ onSuccess: clearCount }),
  );
  const { mutate: seenReplies } = useMutation(
    trpc.reviews.markRepliesSeen.mutationOptions({ onSuccess: clearCount }),
  );

  const newAlerts = alerts.data?.alerts.some((alert) => alert.isNew) ?? false;
  const newFollowers = followers.data?.some((follower) => follower.isNew) ?? false;
  const newPosts =
    (discussions.data?.some((thread) => thread.newPosts > 0) ?? false) ||
    (picks.data?.some((pick) => pick.isNew) ?? false);
  const newRecommended = recommended.data?.some((each) => each.isNew) ?? false;
  const newReplies = replies.data?.some((reply) => reply.isNew) ?? false;
  useEffect(() => {
    if (newAlerts) seenAlerts();
  }, [newAlerts, seenAlerts]);
  useEffect(() => {
    if (newFollowers) seenFollowers();
  }, [newFollowers, seenFollowers]);
  useEffect(() => {
    if (newPosts) seenClubs();
  }, [newPosts, seenClubs]);
  useEffect(() => {
    if (newRecommended) seenRecommended();
  }, [newRecommended, seenRecommended]);
  useEffect(() => {
    if (newReplies) seenReplies();
  }, [newReplies, seenReplies]);

  if (all.some((query) => query.isPending)) return <Loading />;
  if (
    !alerts.data ||
    !followers.data ||
    !invitations.data ||
    !discussions.data ||
    !picks.data ||
    !recommended.data ||
    !replies.data
  ) {
    return (
      <Failed
        message="Your notifications could not be loaded."
        onRetry={() => {
          for (const query of all) void query.refetch();
        }}
      />
    );
  }

  const cameThrough = alerts.data.alerts.filter((alert) => alert.triggeredAt);
  const clubs = invitations.data.length + discussions.data.length + picks.data.length;
  const nothing =
    cameThrough.length +
      followers.data.length +
      clubs +
      recommended.data.length +
      replies.data.length ===
    0;
  // Clubs and their discussions have no screens here yet, so they open on the web.
  const onTheWeb = (path: string) => () => void Linking.openURL(`${API_URL}${path}`);

  return (
    <Screen
      title="Notifications"
      refreshing={all.some((query) => query.isRefetching)}
      onRefresh={() => {
        for (const query of all) void query.refetch();
      }}
    >
      {nothing && <Empty title="Nothing new." />}
      {cameThrough.length > 0 && (
        <Section title="Alerts" count={cameThrough.length}>
          {cameThrough.map((alert) => (
            <TitleRow
              key={alert.id}
              title={alert.title}
              note={
                alert.outcome && (
                  <Text kind="small" tone="fg2">
                    {alert.outcome}
                  </Text>
                )
              }
            />
          ))}
        </Section>
      )}
      {followers.data.length > 0 && (
        <Section title="New followers">
          {followers.data.map((follower) => (
            <Row key={follower.username} name={follower.name} sub={`@${follower.username}`}>
              {follower.isFollowing ? (
                <Text kind="small" tone="fg2">
                  Friends
                </Text>
              ) : (
                <Button
                  label="Follow back"
                  busy={follow.isPending && follow.variables?.username === follower.username}
                  onPress={() => follow.mutate({ username: follower.username })}
                />
              )}
            </Row>
          ))}
        </Section>
      )}
      {clubs > 0 && (
        <Section title="Clubs">
          {invitations.data.map((club) => (
            <Pressable
              key={club.id}
              accessibilityRole="link"
              onPress={onTheWeb(`/clubs/${club.id}`)}
            >
              <Row name={club.name} sub={club.by ? `Invited by ${club.by}` : "Invitation"} />
            </Pressable>
          ))}
          {picks.data.map((pick) => (
            <Pressable
              key={pick.club.id}
              accessibilityRole="link"
              onPress={onTheWeb(`/clubs/${pick.club.id}`)}
            >
              <Row name={pick.title} sub={`Current pick in ${pick.club.name}`} />
            </Pressable>
          ))}
          {discussions.data.map((thread) => (
            <Pressable
              key={thread.id}
              accessibilityRole="link"
              onPress={onTheWeb(`/clubs/${thread.club.id}/discussions/${thread.id}`)}
            >
              <Row name={thread.title} sub={thread.club.name}>
                {thread.newPosts > 0 && (
                  <Text kind="mono" tone="fg2">
                    {thread.newPosts} new
                  </Text>
                )}
              </Row>
            </Pressable>
          ))}
        </Section>
      )}
      {recommended.data.length > 0 && (
        <Section title="Recommended">
          {recommended.data.map((each) => (
            <TitleRow
              key={each.id}
              title={each}
              note={
                <Text kind="small" tone="fg2">
                  {each.note
                    ? `From ${each.fromName ?? each.from}: “${each.note}”`
                    : `From ${each.fromName ?? each.from}`}
                </Text>
              }
            />
          ))}
        </Section>
      )}
      {replies.data.length > 0 && (
        <Section title="Replies">
          {replies.data.map((reply) => (
            <TitleRow
              key={reply.id}
              title={reply}
              note={
                <Text kind="small" tone="fg2">
                  {`${reply.authorName ?? reply.author ?? "A Yousiverse member"}: “${reply.body}”`}
                </Text>
              }
            />
          ))}
        </Section>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  words: { flex: 1, gap: 2 },
});
