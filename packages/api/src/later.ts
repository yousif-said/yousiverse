/**
 * Runs work after the response has been sent, so a page need not wait for it. The web app
 * passes Next's `after`, which keeps a serverless function alive until the work is done.
 */
export type Later = (task: () => Promise<void>) => void;

const waiting = new Set<string>();

/**
 * Hands `task` to `later`, unless work under the same key is already waiting or running in this
 * process, so several people opening one title at once start one refresh, not several.
 */
export function laterOnce(later: Later, key: string, task: () => Promise<void>): void {
  if (waiting.has(key)) return;
  waiting.add(key);
  try {
    later(async () => {
      try {
        await task();
      } finally {
        waiting.delete(key);
      }
    });
  } catch (error) {
    waiting.delete(key);
    throw error;
  }
}
