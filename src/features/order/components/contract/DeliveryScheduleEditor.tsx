"use client";

import { useFieldArray, useWatch } from "react-hook-form";
import { cn } from "cn";
import { Plus, Trash2 } from "lucide-react";

import { CONTRACT_DRAFTING_LABELS } from "@/constants/labels-contract-drafting";
import { formatDate, toLocalIsoDate } from "@/lib/format/date";
import { FORM_INPUT_CLASS, fieldA11y } from "@/components/shared/FormField";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import { editedBatchPlanMismatch, emptyBatchRows } from "../../sales-contract-batch-plan";
import { cartonGaps } from "../../sales-contract-rules";

import { BatchDeadlineField } from "./BatchDeadlineField";
import { BatchPlanNotice } from "./BatchPlanNotice";

import type { UseFormReturn } from "react-hook-form";
import type { ContractFormValues } from "../../sales-contract-form";
import type { Order } from "../../types";

const BATCH_COLUMNS = "grid grid-cols-[minmax(0,20rem)_6rem_7.25rem_auto] gap-3";
const NUM = `${FORM_INPUT_CLASS} w-24 text-right font-[family-name:var(--font-mono)] tabular-nums`;

function FieldError({ id, message }: { id?: string; message?: string }) {
  return message ? (
    <p id={id ? `${id}-error` : undefined} className="text-danger mt-1 text-xs">
      {message}
    </p>
  ) : null;
}

/**
 * Lịch giao nhiều đợt: ngày "giao chậm nhất" của từng đợt (bắt buộc trước khi gửi hợp đồng; kế hoạch 2 §B), số thùng từng
 * dòng đơn. F-04.2: hiện ngay "còn thiếu / dư X thùng" theo từng SKU (Σ thùng các đợt = số thùng dòng đơn) — chỉ báo sớm,
 * BE vẫn kiểm (DELIVERY_SCHEDULE_INVALID). Ngày khách gợi ý (kế hoạch 2 §C) điền cho đợt mới / đợt tạo theo số đợt dự kiến.
 */
export function DeliveryScheduleEditor({
  form,
  lines,
  plannedBatches,
  requestedBatches,
  suggestedDates = [],
  prefilled,
  onDateRejected,
}: {
  form: UseFormReturn<ContractFormValues>;
  lines: readonly Order["lines"][number][];
  /** CT2: the quote's planned delivery batches (E-BO5) — a mismatch with the rows is warned, never blocked. */
  plannedBatches?: number | null;
  /** Chốt 21/12: the pricing request's batch count (`requestedBatchCount`) — compared instead of the quote's plan. */
  requestedBatches?: number | null;
  /** `ContractView.suggestedDeliveryDates`: đợt i gợi ý ngày i. */
  suggestedDates?: readonly string[];
  /** Đợt vừa được điền ngày gợi ý (chưa ai sửa) — đánh dấu "gợi ý, kiểm lại". */
  prefilled?: ReadonlySet<number>;
  /** Ô ngày của đợt `key` còn chữ gõ chưa nhận được (`focus` về ô đó) hoặc hết (`null`). */
  onDateRejected?: (key: string, focus: (() => void) | null) => void;
}) {
  const { control, register, formState } = form;
  const batches = useFieldArray({ control, name: "deliverySchedule" });
  const schedule = useWatch({ control, name: "deliverySchedule" }) ?? [];
  const gaps = cartonGaps(lines, schedule);
  // Ngày theo giờ Việt Nam: cửa sổ giao không bắt đầu trước hôm nay khi gửi hợp đồng (docs 14 BR-23).
  const today = toLocalIsoDate(new Date().toISOString());
  const errors = formState.errors.deliverySchedule;
  const listError = errors?.root?.message ?? errors?.message;
  // One batch that takes every carton: its own rows already read "40 / 40 thùng"
  const tallied = batches.fields.length > 1 || gaps.some((gap) => gap.diff !== 0);
  const mismatch =
    requestedBatches != null
      ? editedBatchPlanMismatch(requestedBatches, batches.fields.length, true)
      : editedBatchPlanMismatch(plannedBatches, batches.fields.length);

  return (
    <fieldset className="min-w-0 space-y-3">
      <legend className="sr-only">Lịch giao</legend>
      {suggestedDates.length > 0 && (
        <p className="text-ink-secondary text-xs">
          {CONTRACT_DRAFTING_LABELS.deadline.customerSuggested(suggestedDates.map(formatDate))}
        </p>
      )}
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
      {batches.fields.map((field, i) => {
        const batchErrors = errors?.[i];
        return (
          <div
            key={field.id}
            className={cn("space-y-2", i > 0 && "border-t border-(--table-line) pt-4")}
          >
            <div className={`${BATCH_COLUMNS} items-start`}>
              <span className="text-ink-primary mt-6 flex h-9 items-center text-sm font-semibold">
                Đợt {i + 1}
              </span>
              <div className="col-span-2">
                <BatchDeadlineField
                  form={form}
                  index={i}
                  today={today}
                  suggestedDay={prefilled?.has(i) ? (suggestedDates[i] ?? null) : null}
                  onRejectedChange={(focus) => onDateRejected?.(field.id, focus)}
                />
              </div>
              {batches.fields.length > 1 && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="mt-6 h-9 w-9"
                  aria-label={`Xoá đợt giao ${i + 1}`}
                  onClick={() => batches.remove(i)}
                >
                  <Trash2 className="size-4" />
                </Button>
              )}
            </div>
            {lines.map((line, j) => {
              const id = `batch-${i}-line-${j}`;
              const message = batchErrors?.lines?.[j]?.cartons?.message;
              return (
                <div key={line.lineId} className="text-[0.8125rem]">
                  <div className={`${BATCH_COLUMNS} text-ink-secondary items-start`}>
                    {/* Mobile: tên SKU co lại, ô số thùng không tràn ra mép khung. */}
                    <label htmlFor={id} className="min-w-0 self-center truncate">
                      <span className="font-[family-name:var(--font-mono)]">{line.sku}</span>
                      {line.designName && (
                        <span className="text-ink-secondary block truncate text-xs">
                          {line.designName}
                        </span>
                      )}
                    </label>
                    <Input
                      {...register(`deliverySchedule.${i}.lines.${j}.cartons`)}
                      {...fieldA11y(id, message, true)}
                      aria-label={`Đợt ${i + 1} — ${line.sku} (thùng)`}
                      inputMode="numeric"
                      className={NUM}
                    />
                    {/* BO-UX-29: số thùng đặt của dòng ngay cạnh ô, không phải kéo xuống bảng đối chiếu. */}
                    <span
                      id={`${id}-hint`}
                      className="flex h-9 items-center whitespace-nowrap tabular-nums"
                    >
                      / {(line.cartons ?? 0).toLocaleString("vi-VN")} thùng
                    </span>
                  </div>
                  <FieldError id={id} message={message} />
                </div>
              );
            })}
            <FieldError
              message={batchErrors?.lines?.message ?? batchErrors?.lines?.root?.message}
            />
          </div>
        );
      })}
      {tallied && (
        <div className="space-y-1.5 border-t border-(--table-line) pt-3 text-[0.8125rem]">
          <p id="batch-tally" className="text-ink-secondary text-xs font-medium">
            Cộng các đợt
          </p>
          <ul aria-labelledby="batch-tally" className="space-y-1.5">
            {gaps.map((gap) => (
              <li
                key={gap.orderLineId}
                className={`${BATCH_COLUMNS} items-baseline ${gap.diff === 0 ? "text-ink-secondary" : "text-danger"}`}
              >
                <span className="truncate font-[family-name:var(--font-mono)]">{gap.sku}</span>
                <span className="w-24 text-right tabular-nums">{gap.scheduled}</span>
                <span className="col-span-2 tabular-nums">
                  / {gap.ordered} thùng
                  {gap.diff < 0 && `, còn thiếu ${-gap.diff} thùng`}
                  {gap.diff > 0 && `, dư ${gap.diff} thùng`}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={batches.fields.length >= 20}
        onClick={() =>
          batches.append({
            // Kế hoạch 2 §C: đợt mới lấy ngày khách gợi ý cùng thứ tự, nếu có.
            windowStart: suggestedDates[batches.fields.length] ?? "",
            windowEnd: suggestedDates[batches.fields.length] ?? "",
            // Đợt mới điền sẵn số thùng CÒN LẠI của từng dòng đơn (Σ các đợt = số thùng dòng đơn, BR-23).
            lines: lines.map((line) => ({
              orderLineId: line.lineId,
              cartons: String(
                Math.max(0, -(gaps.find((gap) => gap.orderLineId === line.lineId)?.diff ?? 0)),
              ),
            })),
          })
        }
      >
        <Plus className="size-3.5" /> Thêm đợt giao
      </Button>
    </fieldset>
  );
}
