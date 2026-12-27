import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Button } from "@/components/button";
import { Field } from "@/components/field";
import { SafetySheet, type SafetyTarget } from "@/components/safety-sheet";
import { Screen } from "@/components/screen";
import { Sheet } from "@/components/sheet";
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
  onReply?: () => void;
  nested?: boolean;
};

function Post({ author, createdAt, edited, body, onReport, onReply, nested }: PostProps) {
  const theme = useTheme();
  const by = author ? `@${author}` : "A Yousiverse member";
  const when = [shortDate(usToday(new Date(createdAt))), edited && "Edited"]
    .filter(Boolean)
    .join(" · ");
  return (
    <View
      style={[
        styles.post,
        nested && styles.nested,
        { backgroundColor: theme.surface, borderColor: theme.line },
      ]}
    >
      <View accessible style={styles.words}>
        <Text kind="title">{by}</Text>
        <Text kind="mono" tone="fg3">
          {when}
        </Text>
        <Text>{body}</Text>
      </View>
      {(onReply || (author && onReport)) && (
        <View style={styles.acts}>
          {onReply && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Reply to ${by}`}
              hitSlop={12}
              onPress={onReply}
            >
              <Text kind="label" tone="fg2">
                Reply
              </Text>
            </Pressable>
          )}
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
  const [answering, setAnswering] = useState<{ id: string; author: string | null } | null>(null);
  const [answer, setAnswer] = useState("");
  const [reported, setReported] = useState<SafetyTarget | null>(null);
  const reply = useMutation(
    trpc.discussions.reply.mutationOptions({
      onSuccess: (_, { parentId }) => {
        if (parentId) setAnswering(null);
        else setDraft("");
        return queryClient.invalidateQueries(trpc.discussions.pathFilter());
      },
    }),
  );

  if (!thread.data) return <LoadingOrFailed query={thread} what="this discussion" />;
  const { title, club, author, createdAt, editedAt, body, mine, replies, isMember } = thread.data;
  const report = (what: string, about: SafetyTarget["about"]) => (username: string) =>
    setReported({ what: `@${username}'s ${what}`, username, about });

  const closeAnswer = () => {
    reply.reset();
    setAnswering(null);
  };
  const failure = reply.isError && (
    <Text kind="small" tone="warn" accessibilityRole="alert">
      Couldn't post it. Try again.
    </Text>
  );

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
      {replies
        .filter((post) => post.parentId === null)
        .map((message) => (
          <View key={message.id} style={styles.message}>
            {[message, ...replies.filter((post) => post.parentId === message.id)].map((post) => (
              <Post
                key={post.id}
                author={post.author}
                createdAt={post.createdAt}
                edited={post.editedAt !== null}
                body={post.body}
                nested={post.parentId !== null}
                onReply={
                  isMember && post.parentId === null
                    ? () => {
                        reply.reset();
                        setAnswer("");
                        setAnswering({ id: post.id, author: post.author });
                      }
                    : undefined
                }
                onReport={post.mine ? null : report("post", { subject: "post", postId: post.id })}
              />
            ))}
          </View>
        ))}
      {isMember && (
        <View style={styles.composer}>
          <Field
            label="Your message"
            placeholder="Add to the discussion"
            value={draft}
            onChangeText={setDraft}
            maxLength={MAX_POST_LENGTH}
            multiline
          />
          {!answering && failure}
          <Button
            label="Post"
            kind="primary"
            busy={reply.isPending}
            disabled={!draft.trim()}
            onPress={() => reply.mutate({ threadId, body: draft.trim() })}
          />
        </View>
      )}
      <Sheet
        open={answering !== null}
        onClose={closeAnswer}
        title={`Reply to ${answering?.author ? `@${answering.author}` : "a Yousiverse member"}`}
      >
        <Field
          label="Your reply"
          value={answer}
          onChangeText={setAnswer}
          maxLength={MAX_POST_LENGTH}
          multiline
        />
        {failure}
        <Button
          label="Reply"
          kind="primary"
          busy={reply.isPending}
          disabled={!answer.trim()}
          onPress={() =>
            answering && reply.mutate({ threadId, parentId: answering.id, body: answer.trim() })
          }
        />
        <Button label="Cancel" disabled={reply.isPending} onPress={closeAnswer} />
      </Sheet>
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
  nested: { marginLeft: 24 },
  message: { gap: 8 },
  words: { gap: 4, alignSelf: "stretch" },
  acts: { flexDirection: "row", gap: 20 },
  composer: { gap: 12 },
});
