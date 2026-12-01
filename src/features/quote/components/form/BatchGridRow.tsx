"use client";

import { Split } from "lucide-react";

import { QUOTE_FORM_LABELS } from "@/constants/labels-quote-form";
import { formatNumber } from "@/lib/format/number";
import { NumberInput } from "@/components/shared/NumberInput";
import { Button } from "@/components/ui/button";

const G = QUOTE_FORM_LABELS.batchGrid;
const MONO = "font-[family-name:var(--font-mono)] tabular-nums";
const TD = "px-2 py-1.5 align-top";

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
      <th scope="row" className={`${TD} text-left font-normal`}>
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
            className={`h-8 w-20 text-right ${MONO}`}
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
