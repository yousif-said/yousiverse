import { Redirect, useLocalSearchParams } from "expo-router";

export default function MovieRedirect() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <Redirect href={{ pathname: "/title/[type]/[id]", params: { type: "movie", id } }} />;
}
