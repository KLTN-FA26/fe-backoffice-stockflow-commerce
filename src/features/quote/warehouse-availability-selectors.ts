/**
 * Hint beside the quote's "Kho dự kiến xuất" — pure (owner decision 2026-12-06). Which of the form's lines are asked
 * about, and the 1–3 word hint of a warehouse. Never reorders or picks a warehouse: Sales choose.
 */

import { QUOTE_WAREHOUSE_HINT } from "@/constants";
import { QUOTE_FORM_LABELS } from "@/constants/labels-quote-form";

import type {
  QuoteWarehouseAvailabilityInput,
  QuoteWarehouseOption,
} from "./warehouse-availability-schemas";

const L = QUOTE_FORM_LABELS.originWarehouse;
const INT = /^\d+$/;

/**
 * The form's lines as the BE takes them: a line without a SKU or a whole number of cartons ≥ 1 is still being typed and
 * is left out. `null` = nothing to ask: no complete line, or a line / a count past what the BE accepts (it would answer
 * 400 for the whole request, so no hint rather than a hint of some lines only).
 */
export function availabilityInput(
  lines: readonly { sku?: string; cartons?: string }[],
): QuoteWarehouseAvailabilityInput | null {
  const complete = lines.flatMap((line) => {
    const sku = (line.sku ?? "").trim();
    const cartons = (line.cartons ?? "").trim();
    if (!sku || !INT.test(cartons) || Number(cartons) < 1) return [];
    return [{ sku, cartons: Number(cartons) }];
  });
  if (complete.length === 0 || complete.length > QUOTE_WAREHOUSE_HINT.maxLines) return null;
  if (complete.some((line) => line.cartons > QUOTE_WAREHOUSE_HINT.maxCartons)) return null;
  return { lines: complete };
}

/** "Đủ hàng · Đủ chỗ" / "Có 12/40 thùng · Thiếu chỗ". */
export function warehouseHint(option: QuoteWarehouseOption): string {
  const cartons = option.lines.reduce((sum, line) => sum + line.cartons, 0);
  const stock = option.holdsEveryLine
    ? L.stock.full
    : L.stock.partial(option.availableCartons, cartons);
  const room = option.exceedsProjected ? L.room.short : L.room.enough;
  return `${stock} · ${room}`;
}
