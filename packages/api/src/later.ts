export type Later = (task: () => Promise<void>) => void;

const waiting = new Set<string>();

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
