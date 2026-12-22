type Typing = { value: string; cancel: () => void };

let current: Typing | undefined;

export const typing = {
  set(next: Typing | undefined) {
    current = next;
  },
  take(): string | undefined {
    current?.cancel();
    return current?.value.trim();
  },
};
