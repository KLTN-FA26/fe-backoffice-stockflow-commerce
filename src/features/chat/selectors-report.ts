/** Chat — pure helpers of the per-agent report (`ChatReports`): its longest period, the unassigned part and CSAT shares. */

import type { ChatAgentsReport } from "./schemas";

/** BE `ChatReports.MAX_DAYS`: `to` không quá `from` + 366 ngày, tức 367 ngày tính cả hai đầu. */
export const REPORT_MAX_DAYS = 367;

/** Từ chừng này lượt đánh giá mới vẽ biểu đồ; ít hơn thì một câu nói đủ. */
export const CSAT_CHART_MIN = 5;

/** Conversations in the total that no Sale holds: the server counts them in the total and in nobody's row. */
export function unassignedConversations({ total, agents }: ChatAgentsReport): number {
  return Math.max(0, total.conversations - agents.reduce((sum, row) => sum + row.conversations, 0));
}

/** Tỉ lệ (0–1) từng mức sao 1–5 trong phân bố CSAT; không có đánh giá → toàn 0. */
export function csatShares(
  distribution: Record<string, number>,
): { star: number; count: number; share: number }[] {
  const counts = [1, 2, 3, 4, 5].map((star) => ({ star, count: distribution[String(star)] ?? 0 }));
  const total = counts.reduce((sum, row) => sum + row.count, 0);
  return counts.map((row) => ({ ...row, share: total === 0 ? 0 : row.count / total }));
}
