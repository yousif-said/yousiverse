import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { creatorLine, statusLabel } from "@yousiverse/api/words";
import { useEffect, useState } from "react";
import { ScrollView, StyleSheet, TextInput, View } from "react-native";
import { Button } from "@/components/button";
import { Card, Row } from "@/components/row";
import { Screen } from "@/components/screen";
import { Section } from "@/components/section";
import { Failed, Loading } from "@/components/states";
import { Text } from "@/components/text";
import { TitleRow } from "@/components/title-row";
import { useTRPC } from "@/lib/api";
import { FONT, RADIUS, useTheme } from "@/lib/theme";
import type { LibraryStatus, MediaType, TitleArt } from "@/lib/titles";

const PAUSE_MS = 350;
const KEPT_MS = 5 * 60_000;

const PLURAL: Record<MediaType, string> = {
  movie: "Movies",
  tv: "TV shows",
  game: "Games",
  book: "Books",
};

const TYPES: { value: MediaType | undefined; label: string }[] = [
  { value: undefined, label: "All" },
  { value: "movie", label: "Movies" },
  { value: "tv", label: "TV" },
  { value: "game", label: "Games" },
  { value: "book", label: "Books" },
];

const KINDS = [
  { value: "titles", label: "Titles", placeholder: "Movies, shows, games, books" },
  { value: "creators", label: "Creators", placeholder: "Directors, actors, authors" },
  { value: "users", label: "Users", placeholder: "Name or username" },
] as const;

const SHELVES = [
  { value: "trending", label: "Trending" },
  { value: "new", label: "New" },
  { value: "soon", label: "Coming soon" },
  { value: "acclaimed", label: "Acclaimed" },
] as const;

type Kind = (typeof KINDS)[number]["value"];
type ShelfKind = (typeof SHELVES)[number]["value"];

export default function Search() {
  const theme = useTheme();
  const [kind, setKind] = useState<Kind | null>(null);
  const [typed, setTyped] = useState("");
  const [query, setQuery] = useState("");
  const chosen = KINDS.find((option) => option.value === kind);

  useEffect(() => {
    const trimmed = typed.trim();
    if (!trimmed) {
      setQuery("");
      return;
    }
    const waiting = setTimeout(() => setQuery(trimmed), PAUSE_MS);
    return () => clearTimeout(waiting);
  }, [typed]);

  return (
    <Screen title="Search">
      <Section title="What are you searching for?">
        <Chips options={KINDS} chosen={kind} onChoose={setKind} />
      </Section>
      {chosen && (
        <TextInput
          key={chosen.value}
          accessibilityLabel={`Search ${chosen.label.toLowerCase()}`}
          value={typed}
          onChangeText={setTyped}
          placeholder={chosen.placeholder}
          placeholderTextColor={theme.fg3}
          autoFocus
          autoCorrect={false}
          autoCapitalize={kind === "users" ? "none" : undefined}
          returnKeyType="search"
          clearButtonMode="while-editing"
          style={[
            styles.input,
            { color: theme.fg, borderColor: theme.lineStrong, backgroundColor: theme.surface },
          ]}
        />
      )}
      {!query || !kind ? (
        <Discover />
      ) : kind === "titles" ? (
        <Titles query={query} />
      ) : kind === "creators" ? (
        <Creators query={query} />
      ) : (
        <Users query={query} />
      )}
    </Screen>
  );
}

function Chips<Value>({
  options,
  chosen,
  onChoose,
}: {
  options: readonly { value: Value; label: string }[];
  chosen: Value | null;
  onChoose: (value: Value) => void;
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={styles.chips}
    >
      {options.map(({ value, label }) => (
        <Button
          key={label}
          label={label}
          selected={chosen === value}
          onPress={() => onChoose(value)}
        />
      ))}
    </ScrollView>
  );
}

type Found = TitleArt & { releaseYear?: number | null; status: LibraryStatus | null };

function FoundTitles({ titles }: { titles: Found[] }) {
  return (
    <View>
      {titles.map((title) => (
        <TitleRow
          key={`${title.type}:${title.providerId}`}
          title={title}
          note={title.status && statusLabel(title.status, title.type)}
        />
      ))}
    </View>
  );
}

const NoResults = ({ query }: { query: string }) => (
  <Text tone="fg2">No results for “{query}”</Text>
);

function useCatalogSearch(query: string, type?: MediaType) {
  const trpc = useTRPC();
  return useQuery(
    trpc.catalog.search.queryOptions(
      { query, types: type && [type] },
      { placeholderData: keepPreviousData, staleTime: KEPT_MS },
    ),
  );
}

function Titles({ query }: { query: string }) {
  const [type, setType] = useState<MediaType | undefined>();
  const search = useCatalogSearch(query, type);
  return (
    <>
      <Chips options={TYPES} chosen={type} onChoose={setType} />
      {search.isPending && <Loading />}
      {search.isError && (
        <Failed message="Couldn't search. Try again." onRetry={() => search.refetch()} />
      )}
      {search.data && search.data.unavailable.length > 0 && (
        <Text kind="small" tone="fg2">
          Unavailable right now: {search.data.unavailable.map((each) => PLURAL[each]).join(", ")}
        </Text>
      )}
      {search.data &&
        (search.data.results.length > 0 ? (
          <FoundTitles titles={search.data.results} />
        ) : (
          <NoResults query={query} />
        ))}
    </>
  );
}

function Creators({ query }: { query: string }) {
  const search = useCatalogSearch(query);
  if (search.isPending) return <Loading />;
  if (search.isError) {
    return <Failed message="Couldn't search. Try again." onRetry={() => search.refetch()} />;
  }
  const { people, authors } = search.data.creators;
  if (people.length + authors.length === 0) return <NoResults query={query} />;
  return (
    <Card>
      {people.map((person) => (
        <Row
          key={person.id}
          name={person.name}
          sub={creatorLine(person)}
          end="›"
          href={{ pathname: "/creators/[kind]/[id]", params: { kind: "person", id: person.id } }}
        />
      ))}
      {authors.map(({ name, key }) => (
        <Row
          key={key ?? name}
          name={name}
          sub="Author"
          end={key && "›"}
          href={
            key
              ? { pathname: "/creators/[kind]/[id]", params: { kind: "author", id: key } }
              : undefined
          }
        />
      ))}
    </Card>
  );
}

function Users({ query }: { query: string }) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const shell = useQuery(trpc.home.shell.queryOptions());
  const search = useQuery(
    trpc.profiles.search.queryOptions({ query }, { placeholderData: keepPreviousData }),
  );
  const following = useQuery(trpc.follows.mine.queryOptions());
  const changed = { onSuccess: () => queryClient.invalidateQueries(trpc.follows.pathFilter()) };
  const follow = useMutation(trpc.follows.follow.mutationOptions(changed));
  const unfollow = useMutation(trpc.follows.unfollow.mutationOptions(changed));
  if (search.isPending || following.isPending) return <Loading />;
  if (search.isError || following.isError) {
    return (
      <Failed
        message="Couldn't search. Try again."
        onRetry={() => void Promise.all([search.refetch(), following.refetch()])}
      />
    );
  }
  if (search.data.length === 0) return <NoResults query={query} />;
  const followed = new Set(following.data.map((person) => person.username));
  const failed = follow.isError ? follow : unfollow.isError ? unfollow : null;
  return (
    <>
      {failed && (
        <Text kind="small" tone="warn" accessibilityRole="alert">
          {`Couldn't ${failed === follow ? "follow" : "unfollow"} @${failed.variables?.username}. Try again.`}
        </Text>
      )}
      <Card>
        {search.data.map(({ username, name }) => {
          const change = followed.has(username) ? unfollow : follow;
          const label = followed.has(username) ? "Unfollow" : "Follow";
          return (
            <Row key={username} name={name} sub={`@${username}`}>
              {username !== shell.data?.username && (
                <Button
                  label={label}
                  accessibilityLabel={`${label} @${username}`}
                  busy={change.isPending && change.variables?.username === username}
                  onPress={() => change.mutate({ username })}
                />
              )}
            </Row>
          );
        })}
      </Card>
    </>
  );
}

function Discover() {
  const trpc = useTRPC();
  const [type, setType] = useState<MediaType | undefined>();
  const [chosen, setChosen] = useState<ShelfKind>("trending");
  const offered = SHELVES.filter(({ value }) => value !== "soon" || type !== "book");
  const shelf = offered.find(({ value }) => value === chosen) ?? SHELVES[0];
  const discover = useQuery(
    trpc.discover.shelf.queryOptions({ kind: shelf.value, type }, { staleTime: KEPT_MS }),
  );
  return (
    <Section title="Discover">
      <View style={styles.discover}>
        <Chips options={TYPES} chosen={type} onChoose={setType} />
        <Chips options={offered} chosen={shelf.value} onChoose={setChosen} />
        {discover.isPending && <Loading />}
        {discover.isError && (
          <Failed message="Couldn't load titles" onRetry={() => discover.refetch()} />
        )}
        {discover.data && <FoundTitles titles={discover.data.titles} />}
        {discover.data?.incomplete && (
          <Text kind="small" tone="fg2">
            Some titles couldn't load
          </Text>
        )}
      </View>
    </Section>
  );
}

const styles = StyleSheet.create({
  input: {
    minHeight: 48,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderRadius: RADIUS.md,
    fontFamily: FONT.sans,
    fontSize: 16,
  },
  chips: { gap: 8, paddingVertical: 2 },
  discover: { gap: 12 },
});
