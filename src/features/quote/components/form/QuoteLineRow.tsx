"use client";

import { Trash2 } from "lucide-react";

import { QUOTE_FORM_LABELS } from "@/constants/labels-quote-form";
import { formatMoney } from "@/lib/format/money";
import { formatNumber } from "@/lib/format/number";
import { Button } from "@/components/ui/button";

import { CartonPriceCell } from "./CartonPriceCell";
import { LINE_BOX, LINE_CELL, LINE_NUM, LINE_SUB } from "./line-cell-classes";
import { FloorCell, SuggestedCell, VerdictCell } from "./LinePriceReference";
import { LinePrintComparison } from "./LinePrintComparison";
import { QuoteLineUnits } from "./QuoteLineUnits";
import { useQuoteLineState } from "./useQuoteLineState";

import type { QuoteFormValues, QuoteLine } from "@/features/quote/types";
import type { ReactNode } from "react";
import type { UseFormReturn } from "react-hook-form";
import type { LinePriceCheck } from "./useLinePriceCheck";

const L = QUOTE_FORM_LABELS.lines;

/**
 * Một hàng của bảng dòng hàng: sản phẩm · thùng · cái (theo yêu cầu giá, chỉ đọc) · giá / thùng · giá sàn · giá đề xuất ·
 * kiểm giá · thành tiền. Giá sàn / đề xuất / kết luận là của kiểm giá cả bản nháp (`useDraftPriceCheck`, một lần gọi BE).
 */
interface QuoteLineRowProps {
  form: UseFormReturn<QuoteFormValues>;
  index: number;
  /** The saved line (name, design) this row edits the price of. */
  saved: QuoteLine | undefined;
  check: LinePriceCheck;
  /** The quote this draft was drawn up again from (C13: its price of the same SKU). */
  previousQuoteId?: string | null;
  /** Ô đầu dòng thay số thứ tự (báo giá bổ sung: vai trò của dòng, flow audit 2026-12-03 §6.3). */
  lead?: ReactNode;
  /** Supplement: removes a KEEP line (absent: no remove button). */
  onRemove?: () => void;
}

export function QuoteLineRow({
  form,
  index,
  saved,
  check,
  previousQuoteId,
  lead,
  onRemove,
}: QuoteLineRowProps) {
  const unitsPerCarton = saved?.unitsPerCarton ?? null;
  const { line, units, amount } = useQuoteLineState(form, index, unitsPerCarton, check.suggested);
  const sku = line?.sku ?? "";
  const name = saved?.designName ?? saved?.productName ?? null;
  const cartons = Number(line?.cartons);

  return (
    <tr>
      <td className={`${LINE_CELL} text-ink-secondary ${LINE_NUM}`}>
        {lead ?? <span className={LINE_BOX}>{index + 1}</span>}
      </td>
      <td className={`${LINE_CELL} min-w-0`}>
        {/* The product name wraps on two lines and the SKU after a hyphen only (never with "-" opening a line, as
            `break-all` did): the column flexes to fit 1440 px. */}
        <span className="flex min-h-9 min-w-0 items-center">
          <span
            className="text-ink-primary line-clamp-2 font-medium break-words"
            title={name ?? sku}
          >
            {name ?? sku}
          </span>
        </span>
        {name && <span className={`${LINE_SUB} block text-left break-words`}>{sku}</span>}
        {sku && <LinePrintComparison sku={sku} previousQuoteId={previousQuoteId} />}
      </td>
      <td className={`${LINE_CELL} text-ink-primary w-24 text-right ${LINE_NUM}`}>
        <span className={`${LINE_BOX} justify-end`}>
          {cartons > 0 ? formatNumber(cartons) : "—"}
        </span>
      </td>
      <td className={`${LINE_CELL} text-ink-primary w-24 text-right ${LINE_NUM}`}>
        <QuoteLineUnits units={units} unitsPerCarton={unitsPerCarton} />
      </td>
      <td className={`${LINE_CELL} w-52`}>
        <CartonPriceCell form={form} index={index} unitsPerCarton={unitsPerCarton} check={check} />
      </td>
      <td className={`${LINE_CELL} w-28 text-right ${LINE_NUM}`}>
        <FloorCell check={check} />
      </td>
      <td className={`${LINE_CELL} w-28 text-right ${LINE_NUM}`}>
        <SuggestedCell check={check} />
      </td>
      <td className={`${LINE_CELL} w-36`}>
        <VerdictCell check={check} />
      </td>
      <td
        className={`${LINE_CELL} text-ink-primary w-32 text-right font-semibold whitespace-nowrap ${LINE_NUM}`}
      >
        <span className={`${LINE_BOX} justify-end`}>
          {amount !== null ? (
            formatMoney(amount, "VND")
          ) : (
            <span className="text-ink-tertiary font-normal">—</span>
          )}
        </span>
      </td>
      <td className={`${LINE_CELL} w-10`}>
        <div className={LINE_BOX}>
          {onRemove && (
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={L.remove(index + 1)}
              title={L.remove(index + 1)}
              onClick={onRemove}
            >
              <Trash2 className="size-3.5" />
            </Button>
          )}
        </div>
      </td>
    </tr>
  );
}
