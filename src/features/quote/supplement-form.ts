/**
 * Form sửa báo giá bổ sung (flow audit 2026-12-03 §6.3): vai trò từng dòng tính từ giá trị đang nhập so với dòng đơn nó
 * tiếp nối — giống cách BE quyết (`SupplementRules.changes`: khác số thùng, hoặc khác giá một cái ở số thùng đó → CHANGE,
 * còn lại KEEP; không trỏ dòng đơn → ADD). Thuần.
 */

import type { SupplementLineRole } from "@/constants/quote-amendments";
import type { Quote, QuoteLineFormValues } from "./types";

/** Một dòng đơn như trước báo giá bổ sung. */
export interface OrderLineBefore {
  orderLineId: string;
  sku: string;
  cartons: number | null;
  unitPrice: number | null;
}

/** Dòng đơn (giữ / đổi / đã bỏ) của báo giá bổ sung, theo id dòng đơn. */
export function orderLinesBefore(quote: Quote | undefined): Map<string, OrderLineBefore> {
  const view = quote?.supplement;
  const map = new Map<string, OrderLineBefore>();
  if (view?.kind !== "SUPPLEMENT") return map;
  for (const line of view.lines)
    if (line.orderLineId)
      map.set(line.orderLineId, {
        orderLineId: line.orderLineId,
        sku: line.sku,
        cartons: line.cartonsBefore,
        unitPrice: line.unitPriceBefore,
      });
  for (const removal of view.removals)
    map.set(removal.orderLineId, {
      orderLineId: removal.orderLineId,
      sku: removal.sku,
      cartons: removal.cartonsBefore,
      unitPrice: removal.unitPriceBefore,
    });
  return map;
}

const INT = /^\d+$/;

/** Giá một cái đang nhập: giá thùng ÷ cái / thùng, hoặc bậc giá duy nhất của dòng cũ; null = chưa biết. */
function unitPriceOf(line: Partial<QuoteLineFormValues>, unitsPerCarton: number | null) {
  const price = line.cartonPrice?.trim() ?? "";
  if (INT.test(price) && unitsPerCarton) return Number(price) / unitsPerCarton;
  const tiers = line.tiers ?? [];
  return !price && tiers.length === 1 && INT.test(tiers[0].unitPrice.trim())
    ? Number(tiers[0].unitPrice)
    : null;
}

export function formLineRole(
  line: Partial<QuoteLineFormValues>,
  before: OrderLineBefore | undefined,
  unitsPerCarton: number | null,
): SupplementLineRole {
  if (!line.amendsOrderLineId || !before) return "ADD";
  const cartons = INT.test(line.cartons?.trim() ?? "") ? Number(line.cartons) : null;
  if (cartons !== before.cartons) return "CHANGE";
  const price = unitPriceOf(line, unitsPerCarton);
  return price !== null && before.unitPrice !== null && price !== before.unitPrice
    ? "CHANGE"
    : "KEEP";
}

/**
 * Dòng đơn đã bỏ được giữ lại: như trên đơn (số thùng và giá đã chốt), BE ghi lại là KEEP. Biết cái / thùng thì theo giá
 * một thùng (F3), không thì một bậc giá một cái.
 */
export function restoredLine(
  before: OrderLineBefore,
  unitsPerCarton: number | null,
): QuoteLineFormValues {
  const price = before.unitPrice;
  const byCarton = price != null && unitsPerCarton ? Math.round(price * unitsPerCarton) : null;
  return {
    sku: before.sku,
    cartons: before.cartons != null ? String(before.cartons) : "",
    cartonPrice: byCarton != null ? String(byCarton) : "",
    unitsPerCarton,
    tiers:
      byCarton == null && price != null ? [{ minQuantity: "1", unitPrice: String(price) }] : [],
    batchCartons: [],
    shippingSurchargePerCarton: "",
    amendsOrderLineId: before.orderLineId,
  };
}
