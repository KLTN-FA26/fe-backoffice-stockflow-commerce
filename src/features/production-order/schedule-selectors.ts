/** Selector thuần của lịch sản xuất (kltn-docs 17 §4.12) — không side effect. */

import {
  ORDER_HOLD_REASON_LABELS,
  ORDER_NEXT_STEP_STRIP_LABELS,
  PRODUCTION_LABELS,
} from "@/constants";

import type { DelayAlertType } from "@/constants";
import type { DelayFlag, ScheduledProductionOrder, ShortDeliveryBatch } from "./schedule-schemas";

/** Live-run 03/12: BE refuses drawing a batch until Sales choose a warehouse and the order is released from hold. */
export const isDrawableBatch = (
  batch: Pick<ShortDeliveryBatch, "shippingWarehouseId" | "holdReason">,
) => !!batch.shippingWarehouseId && batch.holdReason == null;

/** The actionable group and waiting group share the tab's eligibility predicate. */
export function shortBatchGroups(batches: readonly ShortDeliveryBatch[]) {
  return [true, false].map((drawable) => ({
    drawable,
    batches: batches.filter((batch) => isDrawableBatch(batch) === drawable),
  }));
}

export function batchDrawBlockReason(batch: ShortDeliveryBatch): string | null {
  if (batch.holdReason != null) {
    const reason = batch.holdReason;
    const hint = PRODUCTION_LABELS.drawUp.holdHints[reason];
    if (hint) return hint;
    // BE `HoldReason` — mã lạ (BE thêm sau) → câu chung, không đoán
    const label = Object.hasOwn(ORDER_HOLD_REASON_LABELS, reason)
      ? ORDER_HOLD_REASON_LABELS[reason as keyof typeof ORDER_HOLD_REASON_LABELS]
      : null;
    return PRODUCTION_LABELS.drawUp.held(label);
  }
  return batch.shippingWarehouseId ? null : ORDER_NEXT_STEP_STRIP_LABELS.chooseWarehouse.waiting;
}

const DAY_MS = 86_400_000;
const utc = (iso: string) =>
  Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10)));

/** Số ngày từ `today` tới `date` ("yyyy-MM-dd"); âm = đã quá. */
export const daysUntil = (date: string, today: string): number =>
  Math.round((utc(date) - utc(today)) / DAY_MS);

/** Docs 17 §4.12 bước 47: xếp theo ngày cần hàng, cùng ngày thì theo mã. */
export function byNeedByDate(
  entries: readonly ScheduledProductionOrder[],
): ScheduledProductionOrder[] {
  return [...entries].sort(
    (a, b) => a.needByDate.localeCompare(b.needByDate) || a.code.localeCompare(b.code),
  );
}

/** Đợt còn thiếu: cửa sổ giao sớm nhất trước (đợt sắp tới cần lập Đơn sản xuất trước). */
export function byWindowStart(batches: readonly ShortDeliveryBatch[]): ShortDeliveryBatch[] {
  return [...batches].sort(
    (a, b) => (a.windowStart ?? "9999").localeCompare(b.windowStart ?? "9999") || a.seq - b.seq,
  );
}

/** Ngày dự kiến muộn hơn ngày cần hàng — chính điều kiện của AT_RISK (docs 17 §4.12 bước 48). */
export const expectedAfterNeedBy = (
  entry: Pick<ScheduledProductionOrder, "needByDate" | "expectedCompletionDate">,
): boolean =>
  Boolean(entry.expectedCompletionDate && entry.expectedCompletionDate > entry.needByDate);

/**
 * Thứ tự hiện cờ: trễ thật trước nguy cơ (danger trước warning — thứ tự tone của design system), cùng loại thì mở
 * sớm trước.
 */
const FLAG_ORDER: Record<DelayAlertType, number> = {
  PRODUCTION_LATE: 0,
  DELIVERY_LATE: 1,
  AT_RISK: 2,
  PO_NEEDED: 3,
};

export function sortFlags(flags: readonly DelayFlag[]): DelayFlag[] {
  return [...flags].sort(
    (a, b) => FLAG_ORDER[a.type] - FLAG_ORDER[b.type] || a.openedAt.localeCompare(b.openedAt),
  );
}

/**
 * Lọc chữ của lịch (search chính + search trong cột). BE `/production-schedule` không có tham số tìm kiếm → lọc trên
 * các dòng đã tải (tối đa `limit`; bị cắt thì màn đã báo `truncated`).
 */
export interface ScheduleTextFilters {
  /** Tìm kiếm chính: mã Đơn sản xuất, đơn bán, đơn vị, kho, SKU. */
  q: string;
  /** Search trong cột "Đơn sản xuất". */
  code: string;
  /** Search trong cột "Đơn bán" — áp cho cả hai bảng. */
  order: string;
}

const needle = (value: string) => value.trim().toLocaleLowerCase("vi");

/** Ô lọc trống → khớp mọi dòng; không thì một trong các trường chứa chuỗi lọc (không phân biệt hoa thường). */
function matches(filter: string, ...fields: (string | null | undefined)[]): boolean {
  const n = needle(filter);
  return !n || fields.some((field) => field?.toLocaleLowerCase("vi").includes(n));
}

export function filterScheduledOrders(
  rows: readonly ScheduledProductionOrder[],
  filters: ScheduleTextFilters,
): ScheduledProductionOrder[] {
  return rows.filter(
    (row) =>
      matches(
        filters.q,
        row.code,
        row.orderNumber,
        row.producerCode,
        row.producerName,
        row.receivingWarehouseCode,
      ) &&
      matches(filters.code, row.code) &&
      matches(filters.order, row.orderNumber),
  );
}

export function filterShortBatches(
  batches: readonly ShortDeliveryBatch[],
  filters: Pick<ScheduleTextFilters, "q" | "order">,
): ShortDeliveryBatch[] {
  return batches.filter(
    (batch) =>
      matches(
        filters.q,
        batch.orderNumber,
        batch.shippingWarehouseCode,
        ...batch.lines.map((line) => line.sku),
      ) && matches(filters.order, batch.orderNumber),
  );
}

/** Dòng của đợt trong lịch giao (`GET /orders/{id}/delivery-batches`): thùng cần và đã giữ ở kho xuất. */
export interface BatchCoverageLine {
  orderLineId: string;
  sku?: string | null;
  cartons: number;
  heldCartons: number;
}

/** Một dòng trong panel lập Đơn sản xuất. `needed/held/arriving` vắng khi không đọc được lịch giao. */
export interface BatchLineBreakdown {
  orderLineId: string;
  sku: string;
  /** Còn thiếu sau khi trừ hàng đã giữ và Đơn sản xuất đang mở — chính số BE sẽ ghi vào đơn nháp (docs 17 §4.3 bước 6). */
  lacking: number;
  needed?: number;
  held?: number;
  /** Thùng các Đơn sản xuất đang mở còn phải mang về = cần − đã giữ − còn thiếu (không âm). */
  arriving?: number;
}

/**
 * Ghép dòng thiếu của lịch sản xuất với dòng của đợt trong lịch giao. Không có lịch giao → chỉ dòng thiếu. Có → mọi
 * dòng của đợt (dòng đã đủ có `lacking` 0), thêm dòng thiếu mà lịch giao không có.
 */
export function batchLineBreakdown(
  batch: ShortDeliveryBatch,
  coverage?: readonly BatchCoverageLine[],
): BatchLineBreakdown[] {
  const lackingOf = new Map(batch.lines.map((line) => [line.orderLineId, line]));
  if (!coverage?.length)
    return batch.lines.map((line) => ({
      orderLineId: line.orderLineId,
      sku: line.sku,
      lacking: line.cartons,
    }));
  const rows: BatchLineBreakdown[] = coverage.map((line) => {
    const lacking = lackingOf.get(line.orderLineId)?.cartons ?? 0;
    return {
      orderLineId: line.orderLineId,
      sku: line.sku ?? lackingOf.get(line.orderLineId)?.sku ?? "",
      lacking,
      needed: line.cartons,
      held: line.heldCartons,
      arriving: Math.max(0, line.cartons - line.heldCartons - lacking),
    };
  });
  const known = new Set(coverage.map((line) => line.orderLineId));
  for (const line of batch.lines)
    if (!known.has(line.orderLineId))
      rows.push({ orderLineId: line.orderLineId, sku: line.sku, lacking: line.cartons });
  return rows;
}

/**
 * Tổng còn thiếu của đợt: số dòng có thiếu, số thùng, và số sản phẩm (thùng × SL/thùng của dòng đơn bán). Thiếu SL/thùng
 * ở bất kỳ dòng nào → `units` null (không tính một phần rồi hiện như đủ).
 */
export function lackingTotals(
  rows: readonly Pick<BatchLineBreakdown, "orderLineId" | "lacking">[],
  unitsPerCartonOf: (orderLineId: string) => number | null | undefined,
): { lines: number; cartons: number; units: number | null } {
  const lacking = rows.filter((row) => row.lacking > 0);
  let units: number | null = 0;
  for (const row of lacking) {
    const per = unitsPerCartonOf(row.orderLineId);
    units = units === null || per == null ? null : units + row.lacking * per;
  }
  return {
    lines: lacking.length,
    cartons: lacking.reduce((sum, row) => sum + row.lacking, 0),
    units,
  };
}
