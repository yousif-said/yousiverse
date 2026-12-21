import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as WebBrowser from "expo-web-browser";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Button } from "@/components/button";
import { Field } from "@/components/field";
import { Screen } from "@/components/screen";
import { Section } from "@/components/section";
import { Sheet } from "@/components/sheet";
import { Empty, Failed, Loading } from "@/components/states";
import { Text } from "@/components/text";
import { TitleRow } from "@/components/title-row";
import { useTRPC } from "@/lib/api";
import { API_URL } from "@/lib/config";
import { RADIUS, useTheme } from "@/lib/theme";

type SafetyTarget =
  | { kind: "reply"; id: string; username: string; label: string }
  | { kind: "person"; username: string; label: string };

function Card({ children }: { children: React.ReactNode }) {
  const theme = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.line }]}>
      {children}
    </View>
  );
}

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

  const [safetyTarget, setSafetyTarget] = useState<SafetyTarget | null>(null);
  const [reason, setReason] = useState("");
  const [safetyStatus, setSafetyStatus] = useState<string | null>(null);

  const clearCount = () => queryClient.invalidateQueries({ queryKey: trpc.home.shell.queryKey() });
  const refreshSocial = () =>
    Promise.all([
      clearCount(),
      queryClient.invalidateQueries({ queryKey: trpc.recommend.received.queryKey() }),
      queryClient.invalidateQueries({ queryKey: trpc.reviews.replyNews.queryKey() }),
      queryClient.invalidateQueries({ queryKey: trpc.follows.news.queryKey() }),
    ]);

  const follow = useMutation(
    trpc.follows.follow.mutationOptions({
      onSuccess: () => queryClient.invalidateQueries({ queryKey: trpc.follows.news.queryKey() }),
    }),
  );
  const report = useMutation(
    trpc.safety.report.mutationOptions({
      onSuccess: () => {
        setReason("");
        setSafetyStatus("Report submitted");
      },
      onError: () => setSafetyStatus("Something went wrong. Try again."),
    }),
  );
  const block = useMutation(
    trpc.safety.block.mutationOptions({
      onSuccess: async () => {
        await refreshSocial();
        setSafetyTarget(null);
      },
      onError: () => setSafetyStatus("Something went wrong. Try again."),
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
        message="Couldn't load notifications"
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
  const onTheWeb = (path: string) => () => void WebBrowser.openBrowserAsync(`${API_URL}${path}`);
  const openSafety = (target: SafetyTarget) => {
    setReason("");
    setSafetyStatus(null);
    setSafetyTarget(target);
  };

  const replyGroups = new Map<string, typeof replies.data>();
  for (const reply of replies.data) {
    const group = replyGroups.get(reply.mediaId);
    if (group) group.push(reply);
    else replyGroups.set(reply.mediaId, [reply]);
  }

  return (
    <Screen
      title="Notifications"
      refreshing={all.some((query) => query.isRefetching)}
      onRefresh={() => {
        for (const query of all) void query.refetch();
      }}
    >
      {nothing && <Empty title="Nothing new" />}
      {cameThrough.length > 0 && (
        <Section title="Alerts" count={cameThrough.length}>
          <Card>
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
          </Card>
        </Section>
      )}
      {followers.data.length > 0 && (
        <Section title="New followers">
          <Card>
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
          </Card>
        </Section>
      )}
      {clubs > 0 && (
        <Section title="Clubs">
          <Card>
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
                <Row name={pick.title} sub={`${pick.club.name}: current pick`} />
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
          </Card>
        </Section>
      )}
      {recommended.data.length > 0 && (
        <Section title="Recommended">
          <Card>
            {recommended.data.map((each) => (
              <TitleRow
                key={each.id}
                title={each}
                note={
                  <View style={styles.noteRow}>
                    <Text kind="small" tone="fg2" style={styles.noteText}>
                      {each.note
                        ? `From ${each.fromName ?? each.from}: “${each.note}”`
                        : `From ${each.fromName ?? each.from}`}
                    </Text>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Report or block ${each.from}`}
                      hitSlop={8}
                      onPress={() =>
                        openSafety({
                          kind: "person",
                          username: each.from,
                          label: `@${each.from}`,
                        })
                      }
                    >
                      <Text kind="label" tone="fg3">
                        Report
                      </Text>
                    </Pressable>
                  </View>
                }
              />
            ))}
          </Card>
        </Section>
      )}
      {replyGroups.size > 0 && (
        <Section title="Replies">
          <Card>
            {[...replyGroups.entries()].map(([mediaId, group]) => {
              const first = group[0];
              if (!first) return null;
              return (
                <TitleRow
                  key={mediaId}
                  title={first}
                  note={
                    <View style={styles.replyList}>
                      {group.map((reply) => (
                        <View key={reply.id} style={styles.noteRow}>
                          <Text kind="small" tone="fg2" style={styles.noteText}>
                            {`${reply.authorName ?? reply.author ?? "A Yousiverse member"}: “${reply.body}”`}
                          </Text>
                          {reply.author && (
                            <Pressable
                              accessibilityRole="button"
                              accessibilityLabel={`Report or block ${reply.author}`}
                              hitSlop={8}
                              onPress={() =>
                                openSafety({
                                  kind: "reply",
                                  id: reply.id,
                                  username: reply.author as string,
                                  label: `reply by @${reply.author}`,
                                })
                              }
                            >
                              <Text kind="label" tone="fg3">
                                Report
                              </Text>
                            </Pressable>
                          )}
                        </View>
                      ))}
                    </View>
                  }
                />
              );
            })}
          </Card>
        </Section>
      )}

      <Sheet
        open={safetyTarget !== null}
        onClose={() => setSafetyTarget(null)}
        title={safetyTarget ? `Report or block ${safetyTarget.label}` : ""}
      >
        {safetyTarget && (
          <View style={styles.sheetBody}>
            <Field
              label="Reason"
              value={reason}
              onChangeText={setReason}
              placeholder="Describe the issue"
            />
            {safetyStatus && (
              <Text kind="small" tone="fg2">
                {safetyStatus}
              </Text>
            )}
            <Button
              label="Submit report"
              kind="primary"
              busy={report.isPending}
              disabled={!reason.trim()}
              onPress={() => {
                setSafetyStatus(null);
                if (safetyTarget.kind === "reply") {
                  report.mutate({
                    subject: "reply",
                    replyId: safetyTarget.id,
                    reason: reason.trim(),
                  });
                } else {
                  report.mutate({
                    subject: "person",
                    username: safetyTarget.username,
                    reason: reason.trim(),
                  });
                }
              }}
            />
            <Button
              label={`Block @${safetyTarget.username}`}
              busy={block.isPending}
              onPress={() => block.mutate({ username: safetyTarget.username })}
            />
            <Button label="Close" onPress={() => setSafetyTarget(null)} />
          </View>
        )}
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: RADIUS.lg,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 14,
    overflow: "hidden",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  words: { flex: 1, gap: 2 },
  replyList: { gap: 6, marginTop: 2 },
  noteRow: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  noteText: { flex: 1 },
  sheetBody: { gap: 12 },
});
