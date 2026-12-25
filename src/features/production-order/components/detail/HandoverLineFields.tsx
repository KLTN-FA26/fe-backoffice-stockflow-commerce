"use client";

import { useFieldArray, useWatch } from "react-hook-form";

import { PRODUCTION_LABELS } from "@/constants";
import { formatNumber } from "@/lib/format";

import { handoverTotal } from "@/features/production-order/handover";

import { CELL } from "@/components/shared/column-helpers";
import { FORM_INPUT_CLASS } from "@/components/shared/form-control-classes";
import { fieldA11y } from "@/components/shared/FormField";
import { NumberInput } from "@/components/shared/NumberInput";
import { Button } from "@/components/ui/button";

import type { UseFormReturn } from "react-hook-form";
import type { HandoverValues } from "@/features/production-order/handover";

const L = PRODUCTION_LABELS.handover;
const C = PRODUCTION_LABELS.detail.lineColumns;

/** Dòng còn phải làm và số thùng bàn giao lần này; để trống là chưa bàn giao dòng đó. */
export function HandoverLineFields({ form }: { form: UseFormReturn<HandoverValues> }) {
  const { fields } = useFieldArray({ control: form.control, name: "lines" });
  // `fields` giữ giá trị lúc mở; số còn phải làm đổi khi đơn tải lại nên đọc từ giá trị đang có của form
  const lines = useWatch({ control: form.control, name: "lines" });
  const total = handoverTotal(lines);
  const errors = form.formState.errors.lines;
  const fillAll = () =>
    lines.forEach(({ remainingCartons }, index) =>
      form.setValue(
        `lines.${index}.cartons`,
        remainingCartons > 0 ? String(remainingCartons) : "",
        {
          shouldValidate: true,
          shouldDirty: true,
        },
      ),
    );
  return (
    <div>
      <div className="border-border-default overflow-hidden rounded-(--section-radius) border">
        <table className="w-full text-[0.8125rem]">
          <caption className="sr-only">{PRODUCTION_LABELS.detail.lines}</caption>
          <thead className="text-ink-primary bg-bg-subtle border-b border-(--table-line) text-left text-xs">
            <tr>
              <th scope="col" className="px-3 py-2 font-semibold">
                {C.sku}
              </th>
              <th scope="col" className="w-28 px-3 py-2 text-right font-semibold">
                {C.remaining}
              </th>
              <th scope="col" className="w-36 px-3 py-2 text-right font-semibold">
                {L.cartons}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-(--table-line)">
            {fields.map((field, index) => {
              const error = errors?.[index]?.cartons?.message;
              const id = `handover-line-${index}`;
              return (
                <tr key={field.id} className="align-top">
                  <th scope="row" className="px-3 py-3 text-left">
                    <span className={CELL.sku}>{field.sku}</span>
                  </th>
                  <td className="px-3 py-3 text-right">
                    <span className={CELL.number}>
                      {formatNumber(lines[index]?.remainingCartons ?? 0)}
                    </span>
                  </td>
                  <td className="px-3 py-1.5 text-right">
                    <NumberInput
                      {...fieldA11y(id, error)}
                      aria-label={L.cartonsOf(field.sku)}
                      className={`${FORM_INPUT_CLASS} text-right tabular-nums`}
                      {...form.register(`lines.${index}.cartons`)}
                    />
                    {error && (
                      <p id={`${id}-error`} role="alert" className="text-danger mt-1 text-xs">
                        {error}
                      </p>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="mt-2 flex items-center justify-between gap-3">
        <p aria-live="polite" className="text-ink-primary text-[0.8125rem] tabular-nums">
          {total > 0 ? L.total(formatNumber(total)) : L.validation.empty}
        </p>
        <Button type="button" variant="outline" size="sm" onClick={fillAll}>
          {L.fillAll}
        </Button>
      </div>
    </div>
  );
}
