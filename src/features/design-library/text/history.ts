/** Hoàn tác / làm lại của màn soạn. */

export interface History<T> {
  past: readonly T[];
  present: T;
  future: readonly T[];
  /** Nhãn của lần đổi gần nhất: các lần đổi liền nhau cùng nhãn (gõ chữ, kéo ô màu) gộp thành một bước. */
  tag: string | null;
}

const MAX_STEPS = 100;

export const historyOf = <T>(present: T): History<T> => ({
  past: [],
  present,
  future: [],
  tag: null,
});

export function record<T>(history: History<T>, next: T, tag: string | null = null): History<T> {
  if (next === history.present) return history;
  const merged = tag !== null && tag === history.tag;
  return {
    past: merged ? history.past : [...history.past, history.present].slice(-MAX_STEPS),
    present: next,
    future: [],
    tag,
  };
}

export function undo<T>(history: History<T>): History<T> {
  const previous = history.past.at(-1);
  if (previous === undefined) return history;
  return {
    past: history.past.slice(0, -1),
    present: previous,
    future: [history.present, ...history.future],
    tag: null,
  };
}

export function redo<T>(history: History<T>): History<T> {
  const [next, ...future] = history.future;
  if (next === undefined) return history;
  return { past: [...history.past, history.present], present: next, future, tag: null };
}
