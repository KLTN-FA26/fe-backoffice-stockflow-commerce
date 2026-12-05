"use client";

import { useState } from "react";

import { DESIGN_REVIEW_LABELS, DESIGN_ROUND_LABELS } from "@/constants";

import { useCustomerSkuStates } from "@/features/design-review/queries";
import { customerSkuPrefix } from "@/features/design-review/schemas";
import {
  duplicatedCustomerSkus,
  ROUND_APPROVE_BATCH_MAX,
} from "@/features/design-review/selectors";

import { ConfirmDialog } from "@/components/shared/ConfirmDialog";

import { CustomerSkuField } from "./detail/CustomerSkuField";

import type { ApproveRoundInput } from "@/features/design-review/api";

export interface ApproveAllRow {
  id: string;
  version: number;
  name: string;
  variantName: string | null | undefined;
  sourceSku: string | null | undefined;
}

/**
 * "Duyệt tất cả" theo hướng B (kltn-docs 12 §4.5, chốt lại 2026-12-05): một hộp có ô SKU riêng cho từng thiết kế còn chờ,
 * điền sẵn `<SKU quy cách>-`. Mỗi ô qua đủ luật + kiểm trùng ở BE; hai ô không được cùng mã. Chỉ bấm được khi mọi ô dùng
 * được. Mã đã gõ giữ lại khi đóng / mở lại hộp (để sửa ô bị từ chối rồi duyệt tiếp).
 */
export function ApproveAllDialog({
  open,
  onOpenChange,
  rows,
  rest,
  running,
  error,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  rows: readonly ApproveAllRow[];
  /** Số thiết kế còn chờ ngoài lần này (BE nhận tối đa 20 mỗi lần). */
  rest: number;
  running: boolean;
  error: string | null;
  onConfirm: (designs: ApproveRoundInput["designs"]) => void;
}) {
  const [typed, setTyped] = useState<Record<string, string>>({});
  const valueOf = (row: ApproveAllRow) =>
    typed[row.id] ?? (row.sourceSku ? customerSkuPrefix(row.sourceSku) : "");
  const states = useCustomerSkuStates(
    rows.map((row) => ({ designId: row.id, sourceSku: row.sourceSku, value: valueOf(row) })),
  );
  const twice = duplicatedCustomerSkus(states.map((state) => state.code));
  const ready =
    rows.length > 0 && states.every((state) => state.status === "ok" && !twice.has(state.code));

  const submit = () => {
    if (!ready) return;
    onConfirm(
      rows.map((row, i) => ({
        id: row.id,
        version: row.version,
        customerSku: states[i]?.code ?? "",
      })),
    );
  };

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title={DESIGN_ROUND_LABELS.confirmTitle}
      description={`Nhập SKU riêng cho ${rows.length} thiết kế còn chờ rồi duyệt lần lượt. Thiết kế nào không duyệt được sẽ vẫn chờ.`}
      confirmLabel={DESIGN_ROUND_LABELS.approveAll}
      variant="default"
      loading={running}
      closeOnConfirm={false}
      error={error}
      confirmDisabled={!ready}
      onConfirm={submit}
    >
      <ul
        aria-label={DESIGN_REVIEW_LABELS.customerSkuLabel}
        className="flex max-h-[min(24rem,50vh)] flex-col gap-3 overflow-y-auto pr-1"
      >
        {rows.map((row, i) => {
          const state = states[i];
          const duplicate = state?.code && twice.has(state.code);
          return (
            <li key={row.id} className="flex min-w-0 flex-col gap-1">
              <span className="text-ink-primary truncate text-[0.8125rem] font-medium">
                {row.name}
              </span>
              <span className="text-ink-tertiary truncate text-xs">
                {[row.variantName, row.sourceSku].filter(Boolean).join(" · ")}
              </span>
              <CustomerSkuField
                id={`approve-all-sku-${row.id}`}
                label={`${DESIGN_REVIEW_LABELS.customerSkuLabel} — ${row.name}`}
                prefix={row.sourceSku ? customerSkuPrefix(row.sourceSku) : ""}
                value={valueOf(row)}
                onChange={(value) => setTyped((current) => ({ ...current, [row.id]: value }))}
                state={state}
                error={duplicate ? DESIGN_REVIEW_LABELS.customerSkuDuplicate : null}
                disabled={running || !row.sourceSku}
                showHint={false}
              />
            </li>
          );
        })}
      </ul>
      <p className="text-ink-tertiary text-xs">{DESIGN_REVIEW_LABELS.customerSkuBatchHint}</p>
      {running && (
        <p role="status" className="text-ink-secondary text-[0.8125rem]">
          {DESIGN_ROUND_LABELS.running.replace("{n}", String(rows.length))}
        </p>
      )}
      {rest > 0 && (
        <p className="text-ink-secondary text-[0.8125rem]">
          {DESIGN_ROUND_LABELS.batchRest
            .replace("{max}", String(ROUND_APPROVE_BATCH_MAX))
            .replace("{rest}", String(rest))}
        </p>
      )}
    </ConfirmDialog>
  );
}
