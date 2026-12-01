"use client";

import { cn } from "cn";
import { Split } from "lucide-react";

import { QUOTE_FORM_LABELS } from "@/constants/labels-quote-form";
import { formatNumber } from "@/lib/format/number";
import { FORM_INPUT_CLASS } from "@/components/shared/FormField";
import { NumberInput } from "@/components/shared/NumberInput";
import { Button } from "@/components/ui/button";

const G = QUOTE_FORM_LABELS.batchGrid;
const MONO = "font-[family-name:var(--font-mono)] tabular-nums";
const TD = "px-2 py-1.5 align-top";

/**
 * The line column stays put while up to 20 batch columns scroll sideways — mirrored from `DataTable`'s pinned "Thao tác"
 * column: an opaque background (the header's, or the body's) and a thin edge with a soft shadow towards what scrolls.
 */
export const STICKY_LINE_CELL =
  "sticky left-0 shadow-[inset_-1px_0_0_var(--table-line),6px_0_8px_-6px_rgb(0_0_0/0.12)]";

/**
 * One line of the cartons-per-batch grid (VC-10, §1.2): its cartons, one box per batch, what is wrong with it now, and
 * "Chia đều" — enabled once a cell was typed (an untyped line already follows the even split).
 */
export function BatchGridRow({
  lineNo,
  sku,
  cartons,
  cells,
  problem,
  typed,
  onCell,
  onEvenSplit,
}: {
  lineNo: number;
  sku: string;
  cartons: number | null;
  cells: readonly string[];
  problem: string | null;
  typed: boolean;
  onCell: (batchIndex: number, value: string) => void;
  onEvenSplit: () => void;
}) {
  return (
    <tr>
      <th scope="row" className={cn(TD, STICKY_LINE_CELL, "bg-bg-surface text-left font-normal")}>
        <span className="text-ink-primary block">{lineNo}</span>
        <span className={`text-ink-tertiary block text-xs ${MONO}`}>{sku}</span>
        {problem && (
          <span role="alert" className="text-danger block text-xs">
            {problem}
          </span>
        )}
      </th>
      <td className={`${TD} text-right ${MONO}`}>
        {cartons !== null ? formatNumber(cartons) : "—"}
      </td>
      {cells.map((value, k) => (
        <td key={k} className={`${TD} text-right`}>
          <NumberInput
            aria-label={G.cell(lineNo, k + 1)}
            aria-invalid={problem ? true : undefined}
            value={value}
            onChange={(event) => onCell(k, event.target.value)}
            className={cn(FORM_INPUT_CLASS, "w-20 text-right", MONO)}
          />
        </td>
      ))}
      <td className={TD}>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-label={G.evenSplitLabel(lineNo)}
          disabled={!typed}
          onClick={onEvenSplit}
        >
          <Split className="size-3.5" aria-hidden="true" /> {G.evenSplit}
        </Button>
      </td>
    </tr>
  );
}
