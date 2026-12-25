"use client";

import { Controller, useFormContext, useWatch } from "react-hook-form";

import { RECEIPT_COUNT_LABELS } from "@/constants";
import { formatNumber } from "@/lib/format/number";
import { countRowTotal } from "@/features/receipt/count-schemas";
import { countResult } from "@/features/receipt/count-selectors";
import { CodeText } from "@/components/shared/CodeText";
import { CELL } from "@/components/shared/column-helpers";
import { FormSelect } from "@/components/shared/FormSelect";
import { FORM_INPUT_CLASS, FORM_SELECT_CLASS } from "@/components/shared/form-control-classes";
import { Input } from "@/components/ui/input";
import {
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shared/combobox-select";

import { FieldError, NUM } from "../primitives";
import { CountedCartonsCell } from "./CountedCartonsCell";
import { CountResultCell } from "./CountResultCell";

import type { AreaOption } from "@/lib/references/warehouse-layout";
import type { ReceiptCountFormValues } from "@/features/receipt/types";

const C = RECEIPT_COUNT_LABELS.count;
const H = RECEIPT_COUNT_LABELS.handover;

/**
 * Một dòng Đơn sản xuất trong form kiểm đếm: khu nhận, số thùng đã dán nhãn (mã thùng ở panel "Xem thùng"), số thùng
 * mới, và đối chiếu đủ / thiếu / thừa theo số thùng luỹ kế (docs 03 §4.1 bước 2–3).
 */
export function CountLineRow({
  index,
  areas,
  lot,
}: {
  index: number;
  areas: readonly AreaOption[];
  lot: string;
}) {
  const { control, register, formState } = useFormContext<ReceiptCountFormValues>();
  const row = useWatch({ control, name: `rows.${index}` });
  const errors = formState.errors.rows?.[index];
  const locationError = errors?.locationCode?.message;
  const cartonsError = errors?.newCartons?.message;
  const ids = { location: `count-${index}-location`, cartons: `count-${index}-cartons` };
  const total = countRowTotal(row);
  const result = countResult(row);
  // Thùng đã dán nhãn đủ số còn lại → không cần ô thêm thùng; bỏ bớt thùng (hoặc đã gõ số) thì ô hiện lại
  const keptCartons = row.existing.filter((carton) => carton.keep).length;
  const showNewCartons = keptCartons < row.maxCartons || row.newCartons > 0;

  return (
    <tr className="border-t border-(--table-line) align-middle">
      {/* SKU / lô không bẻ dòng: cột SKU đủ rộng, bảng cuộn ngang (có bóng mép) thay vì ép mã xuống 3 dòng */}
      <th scope="row" className="px-3 py-2 text-left font-normal whitespace-nowrap">
        <div className={CELL.sku}>{row.sku}</div>
        <div className="text-ink-tertiary text-xs">
          <CodeText>{C.lot(lot)}</CodeText>
        </div>
      </th>
      <td className="px-3 py-2 text-right whitespace-nowrap tabular-nums">
        <div className="text-ink-primary font-medium">
          {row.handedOver
            ? H.total(formatNumber(row.expectedCartons))
            : C.receivedOfOrdered(row.receivedCartons, row.expectedCartons)}
        </div>
        {!row.handedOver && (
          <div className="text-ink-tertiary text-xs">{C.openCartons(row.maxCartons)}</div>
        )}
      </td>
      <td className="w-44 px-3 py-2">
        <Controller
          control={control}
          name={`rows.${index}.locationCode`}
          render={({ field }) => (
            <FormSelect value={field.value} onValueChange={field.onChange}>
              <SelectTrigger
                id={ids.location}
                aria-label={C.locationAria(row.sku)}
                aria-invalid={!!locationError}
                aria-describedby={locationError ? `${ids.location}-error` : undefined}
                className={FORM_SELECT_CLASS}
              >
                <SelectValue placeholder={C.locationPlaceholder} />
              </SelectTrigger>
              <SelectContent>
                {areas.map((area) => (
                  <SelectItem key={area.locationCode} value={area.locationCode}>
                    {area.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </FormSelect>
          )}
        />
        <FieldError id={`${ids.location}-error`}>{locationError}</FieldError>
      </td>
      <td className="px-3 py-2">
        <div className="space-y-2">
          {row.existing.length > 0 && <CountedCartonsCell index={index} row={row} />}
          {showNewCartons && (
            <div className="flex items-center gap-2">
              <Input
                type="number"
                min={0}
                inputMode="numeric"
                aria-label={C.newCartonsAria(row.sku)}
                aria-invalid={!!cartonsError}
                aria-describedby={cartonsError ? `${ids.cartons}-error` : undefined}
                className={`${FORM_INPUT_CLASS} w-24 ${NUM}`}
                id={ids.cartons}
                {...register(`rows.${index}.newCartons`, { valueAsNumber: true })}
              />
              <label htmlFor={ids.cartons} className="text-ink-secondary text-xs whitespace-nowrap">
                {C.newCartons}
              </label>
            </div>
          )}
        </div>
        <FieldError id={`${ids.cartons}-error`}>{cartonsError}</FieldError>
      </td>
      <CountResultCell row={row} total={total} result={result} />
    </tr>
  );
}
