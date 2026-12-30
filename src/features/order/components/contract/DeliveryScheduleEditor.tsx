"use client";

import { useFieldArray, useWatch } from "react-hook-form";
import { Plus } from "lucide-react";

import { CONTRACT_ESIGN_LIMITS } from "@/constants/contract-esign";
import { CONTRACT_DRAFTING_LABELS } from "@/constants/labels-contract-drafting";
import { CONTRACT_FORM_LABELS } from "@/constants/labels-contract-form";

import { toLocalIsoDate } from "@/lib/format/date";

import { Button } from "@/components/ui/button";

import { editedBatchPlanMismatch, emptyBatchRows } from "../../sales-contract-batch-plan";
import { cartonGaps } from "../../sales-contract-rules";
import { BatchPlanNotice } from "./BatchPlanNotice";
import { DeliveryScheduleTable } from "./DeliveryScheduleTable";
import { DraftSection } from "./DraftSection";

import type { UseFormReturn } from "react-hook-form";
import type { ContractFormValues } from "../../sales-contract-form";
import type { Order } from "../../types";
import type { DraftSectionState } from "./DraftSection";

const T = CONTRACT_FORM_LABELS.delivery;
const TITLE = CONTRACT_DRAFTING_LABELS.sections.schedule;

/**
 * Lịch giao nhiều đợt: ngày "giao chậm nhất" của từng đợt (bắt buộc trước khi gửi hợp đồng; kế hoạch 2 §B), số thùng từng
 * dòng đơn, và cuối mỗi dòng: các đợt cộng lại đủ, thiếu hay dư so với đơn (F-04.2). Ngày khách gợi ý (kế hoạch 2 §C)
 * điền cho đợt mới / đợt tạo theo số đợt dự kiến.
 */
export function DeliveryScheduleEditor({
  state,
  form,
  lines,
  plannedBatches,
  requestedBatches,
  suggestedDates = [],
  prefilled,
  onDateRejected,
}: {
  state: DraftSectionState;
  form: UseFormReturn<ContractFormValues>;
  lines: readonly Order["lines"][number][];
  /** CT2: the quote's planned delivery batches (E-BO5) — a mismatch with the rows is warned, never blocked. */
  plannedBatches?: number | null;
  /** Chốt 21/12: the pricing request's batch count (`requestedBatchCount`) — compared instead of the quote's plan. */
  requestedBatches?: number | null;
  /** `ContractView.suggestedDeliveryDates`: đợt i gợi ý ngày i. */
  suggestedDates?: readonly string[];
  /** Đợt vừa được điền ngày gợi ý (chưa ai sửa) — đánh dấu "Gợi ý". */
  prefilled?: ReadonlySet<number>;
  /** Ô ngày của đợt `key` còn chữ gõ chưa nhận được (`focus` về ô đó) hoặc hết (`null`). */
  onDateRejected?: (key: string, focus: (() => void) | null) => void;
}) {
  const { control, formState } = form;
  const batches = useFieldArray({ control, name: "deliverySchedule" });
  const schedule = useWatch({ control, name: "deliverySchedule" }) ?? [];
  const gaps = cartonGaps(lines, schedule);
  const errors = formState.errors.deliverySchedule;
  const listError = errors?.root?.message ?? errors?.message;
  const count = batches.fields.length;
  const mismatch =
    requestedBatches != null
      ? editedBatchPlanMismatch(requestedBatches, count, true)
      : editedBatchPlanMismatch(plannedBatches, count);

  const addBatch = () =>
    batches.append({
      // Kế hoạch 2 §C: đợt mới lấy ngày khách gợi ý cùng thứ tự, nếu có.
      windowStart: suggestedDates[count] ?? "",
      windowEnd: suggestedDates[count] ?? "",
      // Đợt mới điền sẵn số thùng CÒN LẠI của từng dòng đơn (Σ các đợt = số thùng dòng đơn, BR-23).
      lines: lines.map((line) => ({
        orderLineId: line.lineId,
        cartons: String(
          Math.max(0, -(gaps.find((gap) => gap.orderLineId === line.lineId)?.diff ?? 0)),
        ),
      })),
    });

  return (
    <DraftSection
      section="schedule"
      title={TITLE}
      {...state}
      actions={
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={count >= CONTRACT_ESIGN_LIMITS.batches}
          onClick={addBatch}
        >
          <Plus className="size-3.5" aria-hidden="true" /> {T.add}
        </Button>
      }
    >
      <fieldset className="min-w-0">
        <legend className="sr-only">{TITLE}</legend>
        {(mismatch || listError) && (
          <div className="space-y-2 border-b border-(--table-line) px-4 py-3">
            {mismatch && (
              <BatchPlanNotice
                mismatch={mismatch}
                // Empty rows only — the split of cartons is agreed with the customer, never guessed (QUYET-DINH C1).
                onPrefill={() =>
                  batches.replace(
                    emptyBatchRows(
                      mismatch.planned,
                      lines.map((line) => line.lineId),
                      suggestedDates,
                    ),
                  )
                }
              />
            )}
            {listError && (
              <p role="alert" className="text-danger text-xs">
                {listError}
              </p>
            )}
          </div>
        )}
        <DeliveryScheduleTable
          form={form}
          lines={lines}
          gaps={gaps}
          batchIds={batches.fields.map((field) => field.id)}
          // Ngày theo giờ Việt Nam: cửa sổ giao không bắt đầu trước hôm nay khi gửi hợp đồng (docs 14 BR-23).
          today={toLocalIsoDate(new Date().toISOString())}
          suggestedDates={suggestedDates}
          prefilled={prefilled}
          onRemove={(batch) => batches.remove(batch)}
          onDateRejected={onDateRejected}
        />
      </fieldset>
    </DraftSection>
  );
}
