import * as WebBrowser from "expo-web-browser";
import { authClient } from "./auth-client";
import { API_URL } from "./config";

export const openWeb = (path: string) => WebBrowser.openBrowserAsync(`${API_URL}${path}`);

/** Opens a page of the website signed in. Without a token the website asks for the sign-in itself. */
export async function openWebSignedIn(path: string) {
  const { data } = await authClient.$fetch<{ token: string }>("/from-app/start", {
    method: "POST",
  });
  if (!data) return openWeb(path);
  const carried = new URLSearchParams({ token: data.token, to: path });
  return openWeb(`/from-app#${carried}`);
}
