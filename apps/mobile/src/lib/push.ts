import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import type { Href } from "expo-router";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

let activeToken: string | null = null;

export function getActivePushToken(): string | null {
  return activeToken;
}

export function clearActivePushToken(): void {
  activeToken = null;
}

export async function getPushToken(): Promise<string | null> {
  if (!Device.isDevice) return null;
  const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
  if (!projectId) return null;

  const existing = await Notifications.getPermissionsAsync();
  let status = existing.status;
  if (status !== "granted") {
    const requested = await Notifications.requestPermissionsAsync();
    status = requested.status;
  }
  if (status !== "granted") return null;

  const token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
  activeToken = token;
  return token;
}

export function routeFromPush(data: unknown): Href | null {
  const path = (data as { path?: unknown } | null)?.path;
  if (typeof path !== "string") return null;
  if (path === "/notifications") return "/notifications";
  const match = /^\/(movies|tv|games|books)\/([^/]+)$/.exec(path);
  if (!match) return null;
  const kind =
    match[1] === "movies"
      ? "movie"
      : match[1] === "games"
        ? "game"
        : match[1] === "books"
          ? "book"
          : "tv";
  return { pathname: "/title/[type]/[id]", params: { type: kind, id: match[2] ?? "" } };
}
