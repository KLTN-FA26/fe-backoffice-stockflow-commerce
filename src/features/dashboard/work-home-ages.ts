/**
 * Thời gian chờ của hàng việc Kinh doanh (HOP-DONG-API-A §3) — selector thuần. Số trên hàng vẫn là lệnh đếm riêng của
 * hàng (C-Q "count equals list"); trang việc chỉ đọc ở `GET /sales/work-home` lúc mục chờ lâu nhất bắt đầu chờ.
 */
import { formatDuration } from "@/lib/format/date";

import type { SalesWorkHome } from "./types";
import type { WorkRowState } from "./work-home";

/** Mã hàng "Báo giá chưa trả lời" (`work-queues-sales.ts`), tuổi lấy từ `unansweredQuotes`. */
export const UNANSWERED_QUOTES_ROW = "quote-unanswered";

export interface WorkRowAge {
  /** "3 ngày", "5 giờ" — tính theo `asOf` của BE, không theo đồng hồ trình duyệt. */
  text: string;
  /**
   * Đã quá hạn của hàng: chỉ hàng có hạn do BE nói (báo giá chưa trả lời quá mốc nhắc `followUpAfterDays`). Các hàng
   * trong `queues` không có hạn trong hợp đồng nên không bao giờ tô quá hạn.
   */
  overdue: boolean;
  /** Mốc nhắc (ngày) khi hàng có hạn — cho tooltip. */
  deadlineDays?: number;
}

const ageText = (asOf: string, since: string): string =>
  formatDuration(new Date(asOf).getTime() - new Date(since).getTime());

/** Tuổi theo mã hàng; hàng trống (`oldestSince` null) không có tuổi. */
export function workRowAges(home: SalesWorkHome): Record<string, WorkRowAge> {
  const ages: Record<string, WorkRowAge> = {};
  for (const queue of home.queues) {
    if (queue.oldestSince)
      ages[queue.key] = { text: ageText(home.asOf, queue.oldestSince), overdue: false };
  }
  const unanswered = home.unansweredQuotes;
  if (unanswered.oldestSentAt) {
    ages[UNANSWERED_QUOTES_ROW] = {
      text: ageText(home.asOf, unanswered.oldestSentAt),
      overdue: unanswered.pastFollowUp > 0,
      deadlineDays: unanswered.followUpAfterDays,
    };
  }
  return ages;
}

/** Gắn tuổi vào trạng thái hàng; không có dữ liệu (đang tải, lỗi, hồ sơ khác) → hàng giữ nguyên, không đoán. */
export function withAges(
  states: readonly WorkRowState[],
  ages: Readonly<Record<string, WorkRowAge>> | undefined,
): WorkRowState[] {
  if (!ages) return [...states];
  return states.map((state) => {
    const age = ages[state.row.key];
    return age ? { ...state, age } : state;
  });
}
