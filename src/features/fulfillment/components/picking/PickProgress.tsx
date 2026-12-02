"use client";

import { PICK_SHEET_LABELS } from "@/constants";
import { pickProgress } from "@/features/fulfillment/pick-line-selectors";
import { usePickLines } from "@/features/fulfillment/queries";

/**
 * Tiến độ ở đầu trang nhiệm vụ: "Đã lấy n/m thùng" + thanh mảnh. Cùng khoá React Query với bảng dòng nên không gọi
 * thêm API; chưa có dòng / chưa tải xong thì không hiện.
 */
export function PickProgress({ taskId, enabled }: { taskId: string; enabled: boolean }) {
  const { data } = usePickLines(taskId, enabled);
  if (!data || data.length === 0) return null;
  const { picked, total } = pickProgress(data);
  if (total === 0) return null;
  const percent = Math.round((picked / total) * 100);
  return (
    <span className="inline-flex items-center gap-2">
      <span
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={picked}
        aria-label={PICK_SHEET_LABELS.progress(picked, total)}
        className="bg-bg-muted h-1.5 w-24 overflow-hidden rounded-full"
      >
        <span
          className="bg-positive block h-full rounded-full transition-[width] duration-150 motion-reduce:transition-none"
          style={{ width: `${percent}%` }}
        />
      </span>
      <span className="text-ink-secondary tabular-nums">
        {PICK_SHEET_LABELS.progress(picked, total)}
      </span>
    </span>
  );
}
