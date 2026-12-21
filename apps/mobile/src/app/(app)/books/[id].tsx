import { Redirect, useLocalSearchParams } from "expo-router";

export default function BookRedirect() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <Redirect href={{ pathname: "/title/[type]/[id]", params: { type: "book", id } }} />;
}
