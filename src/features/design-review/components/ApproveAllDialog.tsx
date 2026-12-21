"use client";

import { useState } from "react";

import { DESIGN_REVIEW_LABELS, DESIGN_ROUND_LABELS } from "@/constants";

import { useCustomerSkuStates, usePlateOptionsOf } from "@/features/design-review/queries";
import { customerSkuPrefix } from "@/features/design-review/schemas";
import {
  duplicatedCustomerSkus,
  ROUND_APPROVE_BATCH_MAX,
} from "@/features/design-review/selectors";
import {
  EMPTY_PLATE_FIELDS,
  initialPlateFields,
  toPlateChoice,
} from "@/features/design-review/schemas-plate";

import { ConfirmDialog } from "@/components/shared/ConfirmDialog";

import { CustomerSkuField } from "./detail/CustomerSkuField";
import { PlateChoiceFields } from "./detail/PlateChoiceFields";

import type { ApproveRoundInput } from "@/features/design-review/api";
import type { DesignPlateFields } from "@/features/design-review/schemas-plate";

/** Before the queries of a new row exist. */
const NO_OPTIONS = { data: undefined, isError: false, error: null, refetch: () => undefined };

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
 *
 * Each design also carries its own plate choice (KE-HOACH 3.11.4; the BE refuses a design without one), under its SKU
 * field, from its own `plate-options`; kept like the SKUs across closing and reopening.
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
  const plateQueries = usePlateOptionsOf(
    rows.map((row) => row.id),
    open,
  );
  const [typedPlates, setTypedPlates] = useState<Record<string, DesignPlateFields>>({});
  const platesOf = (row: ApproveAllRow, i: number): DesignPlateFields => {
    const typedRow = typedPlates[row.id] ?? EMPTY_PLATE_FIELDS;
    return { ...typedRow, kind: typedRow.kind ?? initialPlateFields(plateQueries[i]?.data).kind };
  };
  const choices = rows.map((row, i) => toPlateChoice(plateQueries[i]?.data, platesOf(row, i)));
  const ready =
    rows.length > 0 &&
    states.every((state) => state.status === "ok" && !twice.has(state.code)) &&
    choices.every((choice) => choice != null);

  const submit = () => {
    if (!ready) return;
    onConfirm(
      rows.flatMap((row, i) => {
        const plateChoice = choices[i];
        return plateChoice
          ? [{ id: row.id, version: row.version, customerSku: states[i]?.code ?? "", plateChoice }]
          : [];
      }),
    );
  };

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title={DESIGN_ROUND_LABELS.confirmTitle}
      description={`Nhập SKU riêng và chọn khuôn cho ${rows.length} thiết kế còn chờ rồi duyệt lần lượt. Thiết kế nào không duyệt được sẽ vẫn chờ.`}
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
              <PlateChoiceFields
                query={plateQueries[i] ?? NO_OPTIONS}
                fields={platesOf(row, i)}
                onChange={(fields) =>
                  setTypedPlates((current) => ({ ...current, [row.id]: fields }))
                }
                disabled={running}
                designName={row.name}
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
