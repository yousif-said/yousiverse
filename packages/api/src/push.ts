import type { Database } from "@yousiverse/db";
import { pushTokens } from "@yousiverse/db/schema";
import { and, inArray } from "drizzle-orm";
import type { Later } from "./later";
import { notSuspended } from "./visibility";

const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";
const CHUNK_SIZE = 100;

type PushPayload = {
  title: string;
  body: string;
  path?: string;
};

export function queuePush(
  later: Later | undefined,
  db: Database,
  userIds: string[],
  payload: PushPayload,
): void {
  const task = () => sendPushToUsers(db, userIds, payload);
  if (later) later(task);
  else void task();
}

type ExpoTicket = {
  status?: string;
  details?: { error?: string };
};

export async function sendPushToUsers(
  db: Database,
  userIds: string[],
  payload: PushPayload,
): Promise<void> {
  if (userIds.length === 0 || process.env.VITEST || process.env.PROVIDER_FIXTURES === "true") {
    return;
  }
  const uniqueUsers = [...new Set(userIds)];
  let rows: { token: string }[];
  try {
    rows = await db
      .select({ token: pushTokens.token })
      .from(pushTokens)
      .where(and(inArray(pushTokens.userId, uniqueUsers), notSuspended(pushTokens.userId)));
  } catch (error) {
    console.error("Couldn't read push tokens", error);
    return;
  }
  if (rows.length === 0) return;

  const deadTokens: string[] = [];
  for (let i = 0; i < rows.length; i += CHUNK_SIZE) {
    const chunk = rows.slice(i, i + CHUNK_SIZE);
    const messages = chunk.map(({ token }) => ({
      to: token,
      title: payload.title,
      body: payload.body,
      sound: "default",
      ...(payload.path ? { data: { path: payload.path } } : {}),
    }));
    try {
      const response = await fetch(EXPO_PUSH_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(messages),
      });
      if (!response.ok) {
        console.error("Expo push failed", response.status);
        continue;
      }
      const json = (await response.json()) as { data?: ExpoTicket[] };
      const tickets = json.data ?? [];
      for (let j = 0; j < tickets.length; j += 1) {
        if (tickets[j]?.details?.error === "DeviceNotRegistered") {
          const token = chunk[j]?.token;
          if (token) deadTokens.push(token);
        }
      }
    } catch (error) {
      console.error("Expo push request failed", error);
    }
  }

  if (deadTokens.length > 0) {
    try {
      await db.delete(pushTokens).where(inArray(pushTokens.token, deadTokens));
    } catch (error) {
      console.error("Couldn't prune push tokens", error);
    }
  }
}
