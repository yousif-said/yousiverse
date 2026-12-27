import { db } from "@yousiverse/db";
import { providerAnswers } from "@yousiverse/db/schema";
import { and, eq, gt, like, lt } from "drizzle-orm";

const DAY_MS = 24 * 60 * 60 * 1000;
const IN_MEMORY_MS = 60 * 60 * 1000;
const MOST_IN_MEMORY = 600;
const SEARCHES = "search:";

const answers = new Map<string, { at: number; found: Promise<unknown> }>();

async function kept<Answer>(key: string, ask: () => Promise<Answer>): Promise<Answer> {
  try {
    const [stored] = await db
      .select({ answer: providerAnswers.answer })
      .from(providerAnswers)
      .where(
        and(
          eq(providerAnswers.key, key),
          gt(providerAnswers.fetchedAt, new Date(Date.now() - DAY_MS)),
        ),
      );
    if (stored) return stored.answer as Answer;
  } catch (error) {
    console.error("A kept search answer could not be read.", error);
  }
  const answer = await ask();
  try {
    const values = { answer, fetchedAt: new Date() };
    await db
      .insert(providerAnswers)
      .values({ key, ...values })
      .onConflictDoUpdate({ target: providerAnswers.key, set: values });
  } catch (error) {
    console.error("A search answer could not be kept.", error);
  }
  return answer;
}

export function askedOnce<Answer>(search: string, ask: () => Promise<Answer>): Promise<Answer> {
  const held = answers.get(search);
  if (held && Date.now() - held.at < IN_MEMORY_MS) return held.found as Promise<Answer>;

  const found = kept(`${SEARCHES}${search}`, ask);
  answers.delete(search);
  answers.set(search, { at: Date.now(), found });
  found.catch(() => {
    if (answers.get(search)?.found === found) answers.delete(search);
  });
  const [oldest] = answers.keys();
  if (answers.size > MOST_IN_MEMORY && oldest !== undefined) answers.delete(oldest);
  return found;
}

export async function forgetOldSearches(): Promise<number> {
  const gone = await db
    .delete(providerAnswers)
    .where(
      and(
        like(providerAnswers.key, `${SEARCHES}%`),
        lt(providerAnswers.fetchedAt, new Date(Date.now() - DAY_MS)),
      ),
    )
    .returning({ key: providerAnswers.key });
  return gone.length;
}

export async function forgetSearches(): Promise<void> {
  answers.clear();
  await db.delete(providerAnswers).where(like(providerAnswers.key, `${SEARCHES}%`));
}
