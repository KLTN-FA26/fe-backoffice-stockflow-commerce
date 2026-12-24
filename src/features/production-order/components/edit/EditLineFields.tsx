"use client";

import { useFieldArray } from "react-hook-form";

import { PRODUCTION_LABELS } from "@/constants";
import { PRODUCTION_PLATE_LABELS } from "@/constants/labels-plate-set";

import { FORM_INPUT_CLASS } from "@/components/shared/form-control-classes";
import { fieldA11y } from "@/components/shared/FormField";
import { Input } from "@/components/ui/input";

import { EditPlateCell } from "./EditPlateCell";

import type { UseFormReturn } from "react-hook-form";
import type { ProductionOrder, ProductionOrderEditValues } from "@/features/production-order/types";

const E = PRODUCTION_LABELS.edit;
const C = PRODUCTION_LABELS.detail.lineColumns;

/**
 * Dòng của form sửa nháp (`useFieldArray`): số thùng nguyên ≥ 1 (BR-05) và yêu cầu đóng gói / dán nhãn. Không thêm /
 * bớt dòng — dòng do BE điền theo phần thiếu của đợt giao.
 */
export function EditLineFields({
  form,
  order,
}: {
  form: UseFormReturn<ProductionOrderEditValues>;
  /** Bản đã đọc: khuôn của từng dòng và xưởng lúc mở form. */
  order: Pick<ProductionOrder, "lines" | "workshopId">;
}) {
  const { fields } = useFieldArray({ control: form.control, name: "lines" });
  const lineOf = new Map(order.lines.map((line) => [line.orderLineId, line]));
  const errors = form.formState.errors.lines;
  return (
    <div className="border-border-default overflow-x-auto rounded-(--section-radius) border">
      <table className="w-full text-[0.8125rem]">
        <caption className="sr-only">{PRODUCTION_LABELS.detail.lines}</caption>
        <thead className="text-ink-primary bg-bg-subtle border-b border-(--table-line) text-left text-xs">
          <tr>
            <th scope="col" className="px-3 py-2 font-semibold">
              {C.sku}
            </th>
            <th scope="col" className="w-28 px-3 py-2 text-right font-semibold">
              {E.cartons}
            </th>
            <th scope="col" className="px-3 py-2 font-semibold">
              {E.packing}
            </th>
            <th scope="col" className="w-52 px-3 py-2 font-semibold">
              {PRODUCTION_PLATE_LABELS.column}
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-(--table-line)">
          {fields.map((field, index) => {
            const cartonsError = errors?.[index]?.cartons?.message;
            const packingError = errors?.[index]?.packingRequirements?.message;
            const cartonsId = `edit-line-${index}-cartons`;
            const packingId = `edit-line-${index}-packing`;
            return (
              <tr key={field.id} className="align-top">
                <th
                  scope="row"
                  className="px-3 py-3 text-left font-[family-name:var(--font-mono)] font-medium whitespace-nowrap"
                >
                  {field.sku}
                </th>
                <td className="px-3 py-1.5">
                  <Input
                    {...fieldA11y(cartonsId, cartonsError)}
                    aria-label={`${E.cartons} ${field.sku}`}
                    inputMode="numeric"
                    className={`${FORM_INPUT_CLASS} text-right tabular-nums`}
                    {...form.register(`lines.${index}.cartons`)}
                  />
                  {cartonsError && (
                    <p id={`${cartonsId}-error`} role="alert" className="text-danger mt-1 text-xs">
                      {cartonsError}
                    </p>
                  )}
                </td>
                <td className="px-3 py-1.5">
                  <Input
                    {...fieldA11y(packingId, packingError)}
                    aria-label={`${E.packing} ${field.sku}`}
                    className={FORM_INPUT_CLASS}
                    {...form.register(`lines.${index}.packingRequirements`)}
                  />
                  {packingError && (
                    <p id={`${packingId}-error`} role="alert" className="text-danger mt-1 text-xs">
                      {packingError}
                    </p>
                  )}
                </td>
                <td className="px-3 py-1.5">
                  <EditPlateCell
                    form={form}
                    index={index}
                    line={lineOf.get(field.orderLineId)}
                    originalWorkshopId={order.workshopId}
                  />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
