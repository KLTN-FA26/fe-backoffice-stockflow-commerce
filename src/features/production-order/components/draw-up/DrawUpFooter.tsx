"use client";

import { PRODUCTION_LABELS } from "@/constants";
import { WORKSHOP_CHOICE_LABELS } from "@/constants/labels-workshop";
import { formatNumber } from "@/lib/format";

import { lackingTotals } from "@/features/production-order/schedule-selectors";

import { Alert } from "@/components/shared/Alert";
import { Button } from "@/components/ui/button";

import type { ReactNode } from "react";
import type { WorkshopChoiceState } from "@/features/production-order/workshop-choice";

const L = PRODUCTION_LABELS.drawUp;
const REASON_ID = "draw-up-blocked";

/**
 * Thanh đáy cố định của panel lập đơn: xưởng, số dòng và số thùng đơn nháp sẽ có, nút lập; nút khoá thì nói thiếu gì.
 * UI-only — Backend phải re-check quyền, số thiếu và xưởng.
 */
export function DrawUpFooter({
  state,
  unitsPerCartonOf,
  facts = [],
  notice,
  blocked = state.blocked,
  error,
  pending,
  onSubmit,
  onCancel,
}: {
  state: WorkshopChoiceState;
  unitsPerCartonOf: (orderLineId: string) => number | null | undefined;
  /** Thông tin thêm sau số thùng (kho nhận, ngày cần hàng). */
  facts?: readonly string[];
  /** Việc phải làm trước (vd đơn bán chưa chọn kho xuất). */
  notice?: ReactNode;
  /** Lý do khoá nút; `null` = lập được. */
  blocked?: string | null;
  error: string | null;
  pending: boolean;
  onSubmit: () => void;
  onCancel: () => void;
}) {
  const totals = lackingTotals(
    state.picked.map((line) => ({ orderLineId: line.orderLineId, lacking: line.cartons })),
    unitsPerCartonOf,
  );
  const preview = [
    state.option && `${WORKSHOP_CHOICE_LABELS.workshop}: ${state.option.workshopName}`,
    state.picked.length > 0 &&
      L.preview(
        totals.lines,
        formatNumber(totals.cartons),
        totals.units === null ? null : formatNumber(totals.units),
      ),
    ...facts,
  ].filter(Boolean);
  return (
    <div className="flex flex-col gap-2.5">
      {notice}
      {error && <Alert tone="danger">{error}</Alert>}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-ink-secondary text-[0.8125rem]">{preview.join(" · ")}</p>
        <div className="flex items-center gap-2">
          {blocked && (
            <span id={REASON_ID} className="text-ink-tertiary text-xs">
              {blocked}
            </span>
          )}
          <Button type="button" variant="outline" onClick={onCancel}>
            {L.cancel}
          </Button>
          <Button
            type="button"
            onClick={onSubmit}
            disabled={blocked !== null || pending}
            aria-describedby={blocked ? REASON_ID : undefined}
          >
            {L.submit}
          </Button>
        </div>
      </div>
    </div>
  );
}
