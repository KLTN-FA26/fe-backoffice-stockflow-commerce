/** Hàng việc của một bộ mà người xem thấy được: lọc theo quyền (UI-only — BE kiểm lại từng lệnh), gắn phân hệ + mức. */
import { WORK_PLACEMENTS } from "./work-areas";
import { WORK_QUICK_LINKS } from "./work-quick-links";
import { workQueueCards } from "./work-queues";

import type { PermissionCode } from "@/lib/auth";
import type { WorkQuickLink } from "./work-quick-links";
import type { WorkHomeProfile } from "./work-queues";
import type { PlacedRow } from "./use-work-counts";

type Can = (code: PermissionCode) => boolean;

/** Hàng có đủ quyền, theo thứ tự khai báo; mỗi hàng có phân hệ khai trong `WORK_PLACEMENTS` (test bắt buộc đủ). */
export function placedWorkRows(profile: WorkHomeProfile, today: string, can: Can): PlacedRow[] {
  const placements = WORK_PLACEMENTS[profile];
  return workQueueCards(profile, today)
    .flatMap((card) => card.rows)
    .filter((row) => row.permissions.every(can))
    .flatMap((row) => {
      const placement = placements[row.key];
      return placement ? [{ row, placement }] : [];
    });
}

/** Link "Mở nhanh" của bộ mà người xem mở được. */
export const quickLinksFor = (profile: WorkHomeProfile, can: Can): WorkQuickLink[] =>
  WORK_QUICK_LINKS[profile].filter((link) => link.permissions.every(can));
