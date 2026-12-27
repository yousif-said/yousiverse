import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { likesLine } from "@yousiverse/api/words";
import { useIsFocused } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Button } from "@/components/button";
import { Card, Row } from "@/components/row";
import { SafetySheet, type SafetyTarget } from "@/components/safety-sheet";
import { Screen } from "@/components/screen";
import { Section } from "@/components/section";
import { Empty, Failed, Loading } from "@/components/states";
import { Text } from "@/components/text";
import { TitleRow } from "@/components/title-row";
import { useTRPC } from "@/lib/api";
import { useTheme } from "@/lib/theme";

const sentence = (words: string) => words.charAt(0).toUpperCase() + words.slice(1);

/** Marks a kind of news as seen, but only while the person is looking at this tab. */
function useSeen(isNew: boolean, fetchedAt: number, markSeen: () => void) {
  const isFocused = useIsFocused();
  // biome-ignore lint/correctness/useExhaustiveDependencies: a later answer can hold news of its own.
  useEffect(() => {
    if (isFocused && isNew) markSeen();
  }, [isFocused, isNew, fetchedAt, markSeen]);
}

function ReportButton({ what, onPress }: { what: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Report ${what}`}
      hitSlop={12}
      onPress={onPress}
    >
      <Text kind="label" tone="fg3">
        Report
      </Text>
    </Pressable>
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
  const likes = useQuery(trpc.reactions.news.queryOptions());
  const all = [alerts, followers, invitations, discussions, picks, recommended, replies, likes];

  const theme = useTheme();
  const [reported, setReported] = useState<SafetyTarget | null>(null);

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

  const { mutate: seenLikes } = useMutation(
    trpc.reactions.markSeen.mutationOptions({ onSuccess: clearCount }),
  );

  useSeen(
    alerts.data?.alerts.some((alert) => alert.isNew) ?? false,
    alerts.dataUpdatedAt,
    seenAlerts,
  );
  useSeen(
    followers.data?.some((follower) => follower.isNew) ?? false,
    followers.dataUpdatedAt,
    seenFollowers,
  );
  useSeen(
    (discussions.data?.some((thread) => thread.newPosts > 0) ?? false) ||
      (picks.data?.some((pick) => pick.isNew) ?? false),
    Math.max(discussions.dataUpdatedAt, picks.dataUpdatedAt),
    seenClubs,
  );
  useSeen(
    recommended.data?.some((each) => each.isNew) ?? false,
    recommended.dataUpdatedAt,
    seenRecommended,
  );
  useSeen(replies.data?.some((reply) => reply.isNew) ?? false, replies.dataUpdatedAt, seenReplies);
  useSeen(likes.data?.some((liked) => liked.newLikes > 0) ?? false, likes.dataUpdatedAt, seenLikes);

  if (all.some((query) => query.isPending)) return <Loading />;
  if (
    !alerts.data ||
    !followers.data ||
    !invitations.data ||
    !discussions.data ||
    !picks.data ||
    !recommended.data ||
    !replies.data ||
    !likes.data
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
      replies.data.length +
      likes.data.length ===
    0;
  const replyGroups = new Map<string, typeof replies.data>();
  for (const reply of replies.data) {
    const group = replyGroups.get(reply.mediaId);
    if (group) group.push(reply);
    else replyGroups.set(reply.mediaId, [reply]);
  }

  return (
    <Screen
      title="Notifications"
      onRefresh={() => Promise.all(all.map((query) => query.refetch()))}
    >
      {nothing && <Empty title="Nothing new" />}
      {cameThrough.length > 0 && (
        <Section title="Alerts" count={cameThrough.length}>
          <Card>
            {cameThrough.map((alert) => (
              <TitleRow
                key={alert.id}
                title={alert.title}
                note={alert.outcome && sentence(alert.outcome)}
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
                    accessibilityLabel={`Follow back @${follower.username}`}
                    busy={follow.isPending && follow.variables?.username === follower.username}
                    onPress={() => follow.mutate({ username: follower.username })}
                  />
                )}
              </Row>
            ))}
          </Card>
          {follow.isError && (
            <Text
              kind="small"
              tone="warn"
              accessibilityRole="alert"
              style={{ marginTop: 8 }}
            >{`Couldn't follow @${follow.variables?.username}. Try again.`}</Text>
          )}
        </Section>
      )}
      {clubs > 0 && (
        <Section title="Clubs">
          <Card>
            {invitations.data.map((club) => (
              <Row
                key={club.id}
                name={club.name}
                sub={club.by ? `Invited by @${club.by}` : "You're invited"}
                end="›"
                href={{ pathname: "/clubs/[id]", params: { id: club.id } }}
              />
            ))}
            {picks.data.map((pick) => (
              <Row
                key={pick.club.id}
                name={pick.title}
                sub={`Current pick in ${pick.club.name}`}
                end="›"
                href={{ pathname: "/clubs/[id]", params: { id: pick.club.id } }}
              />
            ))}
            {discussions.data.map((thread) => (
              <Row
                key={thread.id}
                name={thread.title}
                sub={thread.club.name}
                end={thread.newPosts > 0 ? `${thread.newPosts} new` : "›"}
                href={{
                  pathname: "/clubs/[id]/discussions/[threadId]",
                  params: { id: thread.club.id, threadId: thread.id },
                }}
              />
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
                note={each.note ? `From @${each.from}: “${each.note}”` : `From @${each.from}`}
                below={
                  each.note && (
                    <ReportButton
                      what={`@${each.from}'s note about ${each.title}`}
                      onPress={() =>
                        setReported({
                          what: `@${each.from}'s note`,
                          username: each.from,
                          about: { subject: "note", recommendationId: each.id },
                        })
                      }
                    />
                  )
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
                  note={group.length === 1 ? "1 reply" : `${group.length} replies`}
                  below={group.map(({ id, author, body }) => (
                    <View key={id} style={[styles.reply, { borderColor: theme.line }]}>
                      <Text kind="small" tone="fg2">
                        {`${author ? `@${author}` : "A Yousiverse member"}: “${body}”`}
                      </Text>
                      {author && (
                        <ReportButton
                          what={`@${author}'s reply about ${first.title}`}
                          onPress={() =>
                            setReported({
                              what: `@${author}'s reply`,
                              username: author,
                              about: { subject: "reply", replyId: id },
                            })
                          }
                        />
                      )}
                    </View>
                  ))}
                />
              );
            })}
          </Card>
        </Section>
      )}
      {likes.data.length > 0 && (
        <Section title="Likes">
          <Card>
            {likes.data.map((liked) =>
              liked.kind === "review" || liked.kind === "reply" ? (
                <TitleRow key={`${liked.kind}:${liked.id}`} title={liked} note={likesLine(liked)} />
              ) : (
                <Row
                  key={`${liked.kind}:${liked.id}`}
                  name={liked.threadTitle}
                  sub={`${liked.clubName}: ${likesLine(liked)}`}
                  end="›"
                  href={{
                    pathname: "/clubs/[id]/discussions/[threadId]",
                    params: { id: liked.clubId, threadId: liked.threadId },
                  }}
                />
              ),
            )}
          </Card>
        </Section>
      )}

      <SafetySheet target={reported} onClose={() => setReported(null)} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  reply: {
    gap: 6,
    alignItems: "flex-start",
    paddingTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
