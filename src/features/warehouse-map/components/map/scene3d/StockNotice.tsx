"use client";

import { UI_LABELS } from "@/constants";
import { formatNumber } from "@/lib/format";

const S = UI_LABELS.warehouseMap.map.scene;

/** Điều toàn cảnh không vẽ đủ — mỗi điều đang đúng là một dòng, không điều nào che điều khác. */
export interface OverviewNotice {
  /** Kho lớn hơn trần đọc tồn → chỉ một phần. */
  partial: { shown: number; total: number } | null;
  /** Đọc tồn cả kho lỗi. */
  failed: boolean;
  /** Không đọc được thùng thật của kho (xếp thử) — toàn cảnh không vẽ thùng nào. */
  packingFailed: boolean;
  /** Thiếu quyền đọc thùng — không gọi API thùng. */
  packingForbidden: boolean;
}

/**
 * Nhãn góc trái-dưới cảnh toàn cảnh khi thùng hàng KHÔNG phản ánh đủ tồn: kho lớn hơn trần đọc (chỉ vẽ một phần),
 * đọc tồn / thùng lỗi, hoặc thiếu quyền xem thùng. Không im lặng — người xem phải biết (BR-05).
 */
export function StockNotice({ partial, failed, packingFailed, packingForbidden }: OverviewNotice) {
  const lines = [
    packingForbidden && S.overviewPackingForbidden,
    packingFailed && S.overviewPackingFailed,
    failed && S.overviewStockFailed,
    !failed &&
      partial &&
      S.overviewStockPartial(formatNumber(partial.shown), formatNumber(partial.total)),
  ].filter((line): line is string => Boolean(line));
  if (lines.length === 0) return null;
  return (
    <div
      role="status"
      className="bg-bg-surface border-border-default text-ink-secondary absolute bottom-3 left-3 rounded-(--card-radius) border px-2.5 py-1.5 text-xs shadow-(--sh-sm)"
    >
      {lines.map((line) => (
        <p key={line}>{line}</p>
      ))}
    </div>
  );
}
