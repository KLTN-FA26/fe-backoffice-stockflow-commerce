"use client";

import { useId } from "react";

import { WORKSHOP_CHOICE_LABELS as L } from "@/constants/labels-workshop";
import { formatDate, formatNumber } from "@/lib/format";

import { validCartons } from "@/features/production-order/workshop-choice";

import { CELL } from "@/components/shared/column-helpers";
import { FORM_INPUT_CLASS } from "@/components/shared/form-control-classes";
import { NumberInput } from "@/components/shared/NumberInput";
import { StatusTag } from "@/components/shared/StatusTag";
import { Checkbox } from "@/components/ui/checkbox";

import type {
  WorkshopOption,
  WorkshopOptionLine,
} from "@/features/production-order/workshop-choice-schemas";

const TD = "px-3.5 py-2 align-top";

/** Dữ kiện một xưởng với một dòng: in được không, có giữ khuôn không, in lần cuối khi nào. */
function Facts({ line }: { line: WorkshopOptionLine | undefined }) {
  if (!line) return null;
  return (
    <>
      {line.printable ? (
        <span className={CELL.text}>{L.printable}</span>
      ) : (
        <StatusTag tone="warning">{L.notPrintable}</StatusTag>
      )}
      <span className={`${CELL.sub} block`}>
        {line.keepsPlates ? L.keepsPlates : L.noPlates} ·{" "}
        {line.lastPrintedAt ? L.lastPrinted(formatDate(line.lastPrintedAt)) : L.neverPrinted}
      </span>
    </>
  );
}

/** Một dòng còn thiếu: dữ kiện của từng xưởng, ô tick và số thùng giao xưởng đang chọn (`canGive`: xưởng đó in được). */
export function WorkshopMatrixRow({
  row,
  options,
  canGive,
  value,
  onChange,
}: {
  row: WorkshopOptionLine;
  options: readonly WorkshopOption[];
  canGive: boolean;
  /** Số thùng đang gõ; vắng = chưa tick. */
  value: string | undefined;
  onChange: (value: string | null) => void;
}) {
  const errorId = useId();
  const ticked = value !== undefined;
  const invalid = ticked && !validCartons(value, row);
  return (
    <tr className="border-border-default border-b last:border-b-0">
      <th scope="row" className={`${TD} text-left`}>
        <span className={CELL.sku}>{row.sku}</span>
      </th>
      <td className={`${TD} text-right`}>
        <span className={`${CELL.number} font-semibold`}>{formatNumber(row.lackingCartons)}</span>
      </td>
      {options.map((option) => (
        <td key={option.workshopId} className={TD}>
          <Facts line={option.lines.find((line) => line.orderLineId === row.orderLineId)} />
        </td>
      ))}
      <td className={TD}>
        <div className="flex items-center gap-2">
          <Checkbox
            aria-label={L.giveLine(row.sku)}
            checked={ticked}
            disabled={!canGive}
            onCheckedChange={(on) => onChange(on === true ? String(row.lackingCartons) : null)}
          />
          <NumberInput
            aria-label={L.cartonsOf(row.sku)}
            aria-invalid={invalid || undefined}
            aria-describedby={invalid ? errorId : undefined}
            value={value ?? ""}
            disabled={!ticked}
            onChange={(event) => onChange(event.target.value)}
            className={`${FORM_INPUT_CLASS} w-24 text-right tabular-nums`}
          />
        </div>
        {invalid && (
          <p id={errorId} role="alert" className="text-danger mt-1 text-xs">
            {L.cartonsRange(row.lackingCartons)}
          </p>
        )}
      </td>
    </tr>
  );
}
