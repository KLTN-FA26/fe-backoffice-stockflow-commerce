"use client";

import { useRef, useState } from "react";

/** Kết quả một phần tử của lần chạy tuần tự (quét / cất từng thùng). */
export interface SequentialResult {
  key: string;
  ok: boolean;
  message?: string;
}

/**
 * Chạy một thao tác cho từng phần tử, LẦN LƯỢT (không Promise.all): mỗi lần cất / quét là một giao dịch BE khoá ô kệ
 * và chuyến, nên gửi song song chỉ tranh khoá và có thể đọc sức chứa cũ. Lỗi một phần tử không dừng các phần tử sau;
 * mỗi phần tử có kết quả riêng để thử lại đúng phần tử lỗi. Khoá chạy lặp bằng ref (state cập nhật chậm một nhịp).
 */
export function useSequentialRun() {
  const running = useRef(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);

  async function run(
    keys: readonly string[],
    step: (key: string) => Promise<unknown>,
    messageOf: (error: unknown) => string,
  ): Promise<SequentialResult[]> {
    if (running.current || keys.length === 0) return [];
    running.current = true;
    const results: SequentialResult[] = [];
    setProgress({ done: 0, total: keys.length });
    try {
      for (const [index, key] of keys.entries()) {
        try {
          await step(key);
          results.push({ key, ok: true });
        } catch (error: unknown) {
          results.push({ key, ok: false, message: messageOf(error) });
        }
        setProgress({ done: index + 1, total: keys.length });
      }
    } finally {
      running.current = false;
      setProgress(null);
    }
    return results;
  }

  return { run, progress, running: progress !== null };
}
