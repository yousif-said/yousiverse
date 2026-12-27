import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Button } from "@/components/button";
import { Field } from "@/components/field";
import { SafetySheet, type SafetyTarget } from "@/components/safety-sheet";
import { Screen } from "@/components/screen";
import { LoadingOrFailed } from "@/components/states";
import { Text } from "@/components/text";
import { useTRPC } from "@/lib/api";
import { shortDate, usToday } from "@/lib/days";
import { RADIUS, useTheme } from "@/lib/theme";

const MAX_POST_LENGTH = 5000;

type PostProps = {
  author: string | null;
  createdAt: string;
  edited: boolean;
  body: string;
  onReport: ((author: string) => void) | null;
};

function Post({ author, createdAt, edited, body, onReport }: PostProps) {
  const theme = useTheme();
  const by = author ? `@${author}` : "A Yousiverse member";
  const when = [shortDate(usToday(new Date(createdAt))), edited && "Edited"]
    .filter(Boolean)
    .join(" · ");
  return (
    <View style={[styles.post, { backgroundColor: theme.surface, borderColor: theme.line }]}>
      <View accessible style={styles.words}>
        <Text kind="title">{by}</Text>
        <Text kind="mono" tone="fg3">
          {when}
        </Text>
        <Text>{body}</Text>
      </View>
      {author && onReport && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Report or block ${by}`}
          hitSlop={12}
          onPress={() => onReport(author)}
        >
          <Text kind="label" tone="fg3">
            Report
          </Text>
        </Pressable>
      )}
    </View>
  );
}

export default function DiscussionScreen() {
  const { threadId } = useLocalSearchParams<{ threadId: string }>();
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const thread = useQuery(trpc.discussions.get.queryOptions({ id: threadId }));
  const [draft, setDraft] = useState("");
  const [reported, setReported] = useState<SafetyTarget | null>(null);
  const reply = useMutation(
    trpc.discussions.reply.mutationOptions({
      onSuccess: () => {
        setDraft("");
        return queryClient.invalidateQueries(trpc.discussions.pathFilter());
      },
    }),
  );

  if (!thread.data) return <LoadingOrFailed query={thread} what="this discussion" />;
  const { title, club, author, createdAt, editedAt, body, mine, replies, isMember } = thread.data;
  const report = (what: string, about: SafetyTarget["about"]) => (username: string) =>
    setReported({ what: `@${username}'s ${what}`, username, about });

  return (
    <Screen title={title} pushed onRefresh={thread.refetch}>
      <Text kind="mono" tone="fg2">
        {club.name}
      </Text>
      <Post
        author={author}
        createdAt={createdAt}
        edited={editedAt !== null}
        body={body}
        onReport={mine ? null : report("discussion", { subject: "discussion", threadId })}
      />
      {replies.map((post) => (
        <Post
          key={post.id}
          author={post.author}
          createdAt={post.createdAt}
          edited={post.editedAt !== null}
          body={post.body}
          onReport={post.mine ? null : report("post", { subject: "post", postId: post.id })}
        />
      ))}
      {isMember && (
        <View style={styles.composer}>
          <Field
            label="Your reply"
            placeholder="Add to the discussion"
            value={draft}
            onChangeText={setDraft}
            maxLength={MAX_POST_LENGTH}
            multiline
          />
          {reply.isError && (
            <Text kind="small" tone="warn" accessibilityRole="alert">
              Couldn't post your reply. Try again.
            </Text>
          )}
          <Button
            label="Reply"
            kind="primary"
            busy={reply.isPending}
            disabled={!draft.trim()}
            onPress={() => reply.mutate({ threadId, body: draft.trim() })}
          />
        </View>
      )}
      <SafetySheet target={reported} onClose={() => setReported(null)} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  post: {
    borderRadius: RADIUS.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 14,
    gap: 10,
    alignItems: "flex-start",
  },
  words: { gap: 4, alignSelf: "stretch" },
  composer: { gap: 12 },
});
