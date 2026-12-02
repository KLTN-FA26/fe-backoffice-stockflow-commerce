"use client";

import { HELD_CARTON_STATE, PUTAWAY_HELD_ORDER_LABELS } from "@/constants";

import { Button } from "@/components/ui/button";

import type { HeldCarton } from "@/features/putaway/types";

const L = PUTAWAY_HELD_ORDER_LABELS.drawer;
const MONO = "font-[family-name:var(--font-mono)] tabular-nums";

/**
 * LPN của một đơn tạm giữ trong panel: mã, vị trí hiện tại (khu xuất hàng), trạng thái quét, lỗi quét gần nhất và nút
 * "Quét" — chỉ bấm được khi thùng còn quét được vào chuyến (không trùng, không thuộc chuyến khác). UI-only; BE kiểm lại.
 */
export function HeldCartonList({
  cartons,
  errors,
  busy,
  onScan,
}: {
  cartons: readonly HeldCarton[];
  errors: Readonly<Record<string, string>>;
  busy: boolean;
  onScan: (lpn: string) => void;
}) {
  return (
    <ul
      aria-label={L.lpn}
      className="border-border-default divide-y divide-(--table-line) rounded-(--section-radius) border"
    >
      {cartons.map((carton) => (
        <li key={carton.lpn} className="flex flex-wrap items-center gap-3 px-3 py-2.5">
          <div className="min-w-0 flex-1 space-y-0.5">
            <p className={`text-ink-primary text-[0.8125rem] font-semibold ${MONO}`}>
              {carton.lpn}
            </p>
            <p className="text-ink-tertiary text-xs">
              {L.location}: <span className={MONO}>{carton.locationCode}</span> · {carton.sku}
            </p>
            <p className="text-ink-secondary text-xs">{L.states[carton.state]}</p>
            {errors[carton.lpn] && (
              <p role="alert" className="text-danger text-xs">
                {errors[carton.lpn]}
              </p>
            )}
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-label={L.scanOf(carton.lpn)}
            disabled={busy || carton.state !== HELD_CARTON_STATE.ELIGIBLE}
            onClick={() => onScan(carton.lpn)}
          >
            {L.scan}
          </Button>
        </li>
      ))}
    </ul>
  );
}
