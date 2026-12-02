import { cn } from "cn";

import { MOVE_LABELS } from "@/constants/move";

import type { ReactNode } from "react";

const MONO = "font-[family-name:var(--font-mono)]";

/**
 * Một thùng trong bảng lệnh chuyển: LPN đậm, dòng dưới SKU · lô · số cái, bên phải vị trí đang nằm (thứ phải thấy ngay
 * khi chọn đích) và nút thao tác. Hai tầng thay bảng nhiều cột để cột hẹp không đẩy vị trí khuất sau thanh cuộn.
 */
export function CartonLine({
  lpn,
  sku,
  lotNumber,
  onHand,
  locationCode,
  invalid = false,
  note,
  action,
}: {
  lpn: string;
  sku: string | null;
  lotNumber?: string | null;
  onHand: number | null;
  locationCode?: string | null;
  invalid?: boolean;
  /** Thay dòng SKU · lô · số cái (vd "Chưa tra được thùng"). */
  note?: ReactNode;
  action: ReactNode;
}) {
  const detail = [
    sku,
    lotNumber && MOVE_LABELS.lotOf(lotNumber),
    onHand !== null && MOVE_LABELS.pieces(onHand),
  ].filter(Boolean);
  return (
    <li className="flex items-center gap-3 py-2" data-invalid={invalid || undefined}>
      <div className="min-w-0 flex-1">
        <p
          className={cn(
            MONO,
            "truncate text-[0.8125rem] font-medium",
            invalid ? "text-danger" : "text-ink-primary",
          )}
        >
          {lpn}
        </p>
        <p className="text-ink-secondary truncate text-xs">{note ?? detail.join(" · ")}</p>
      </div>
      {locationCode && (
        <div className="shrink-0 text-right">
          <p className="text-ink-tertiary text-[0.6875rem]">{MOVE_LABELS.currentAt}</p>
          <p className={cn(MONO, "text-ink-primary text-xs")}>{locationCode}</p>
        </div>
      )}
      <div className="shrink-0">{action}</div>
    </li>
  );
}
