/** Selector thuần của Đơn sản xuất — không side effect, test được không cần React. */

import type {
  EditInput,
  ProductionOrder,
  ProductionOrderEditValues,
  ProductionOrderLine,
} from "./types";

export interface ProductionOrderTotals {
  cartons: number;
  awaitingReceiptCartons: number;
  receivedCartons: number;
  remainingCartons: number;
  totalUnits: number;
}

/** Σ đặt / chờ kho đếm / đã nhập / còn phải làm / tổng cái của các dòng (docs 17 §4.3 bước 11: theo số thùng). */
export function productionOrderTotals(
  order: Pick<ProductionOrder, "lines">,
): ProductionOrderTotals {
  return order.lines.reduce(
    (sum, line) => ({
      cartons: sum.cartons + line.cartons,
      awaitingReceiptCartons: sum.awaitingReceiptCartons + line.awaitingReceiptCartons,
      receivedCartons: sum.receivedCartons + line.receivedCartons,
      remainingCartons: sum.remainingCartons + line.remainingCartons,
      totalUnits: sum.totalUnits + line.totalUnits,
    }),
    {
      cartons: 0,
      awaitingReceiptCartons: 0,
      receivedCartons: 0,
      remainingCartons: 0,
      totalUnits: 0,
    },
  );
}

/** BR-25 (docs 17 §6): có cảnh báo sức chứa kho nhận không — vượt dự kiến hoặc vượt nếu gửi hết đơn nháp. Không chặn. */
export function hasCapacityWarning(order: Pick<ProductionOrder, "capacity">): boolean {
  const capacity = order.capacity;
  return Boolean(capacity && (capacity.exceedsProjected || capacity.exceedsIfAllApproved));
}

/**
 * Mã kho nhận để hiện — BE kèm `receivingWarehouseCode` (#286); BE cũ: bảng sức chứa kèm trong response (Điều phối
 * sản xuất không có quyền đọc danh mục kho).
 */
export const receivingWarehouseCode = (
  order: Pick<ProductionOrder, "capacity"> &
    Partial<Pick<ProductionOrder, "receivingWarehouseCode">>,
): string | null => order.receivingWarehouseCode ?? order.capacity?.board.warehouseCode ?? null;

/** Tên kho nhận (#286 `receivingWarehouseName`, dự phòng tên trong bảng sức chứa); `null` khi không có. */
export const receivingWarehouseName = (
  order: Pick<ProductionOrder, "capacity"> &
    Partial<Pick<ProductionOrder, "receivingWarehouseName">>,
): string | null => order.receivingWarehouseName ?? order.capacity?.board.warehouseName ?? null;

/** "Mã · Tên" của một xưởng / kho; thiếu một trong hai thì phần còn lại; không có gì → `null`. */
export function codeNameLabel(
  code: string | null | undefined,
  name: string | null | undefined,
): string | null {
  if (code && name) return `${code} · ${name}`;
  return name || code || null;
}

/** Tên xưởng ghi trên chính đơn (BE chép lại lúc gửi); mã chỉ khi thiếu tên. */
export const workshopLabelOf = (
  order: Partial<Pick<ProductionOrder, "workshopCode" | "workshopName">>,
): string | null => order.workshopName || order.workshopCode || null;

/**
 * Nhãn chip lọc xưởng / kho nhận đọc từ các dòng đã tải (#286) — khi danh mục không đọc được, thay cho mảnh UUID.
 * `null` khi chưa có dòng nào của id đó.
 */
export function filterLabelOnRows(
  rows: readonly ProductionOrder[] | undefined,
  filter: { workshopId?: string | null; warehouseId?: string | null },
): string | null {
  const row = rows?.find((order) =>
    filter.workshopId
      ? order.workshopId === filter.workshopId
      : order.receivingWarehouseId === filter.warehouseId,
  );
  if (!row) return null;
  return filter.workshopId
    ? workshopLabelOf(row)
    : codeNameLabel(receivingWarehouseCode(row), receivingWarehouseName(row));
}

/** Bản ghi → giá trị form sửa nháp. */
export function editValuesOf(order: ProductionOrder): ProductionOrderEditValues {
  return {
    workshopId: order.workshopId,
    needByDate: order.needByDate,
    note: order.note ?? "",
    sampleApprovalRequired: order.sampleApprovalRequired,
    sampleRequiredByDefault: order.sampleRequiredByDefault,
    sampleWaiverReason: order.sampleWaiverReason ?? "",
    lines: order.lines.map((line) => ({
      orderLineId: line.orderLineId,
      sku: line.sku,
      cartons: String(line.cartons),
      packingRequirements: line.packingRequirements ?? "",
      plateOffered: plateChoiceOffered(line),
      plateAction: "TRANSFER" as const,
    })),
  };
}

/**
 * Khuôn của dòng đang dùng ở xưởng khác xưởng của đơn: điều phối chọn chuyển khuôn sang (mặc định) hay làm khuôn mới tại
 * đây (BE `PlateSetService`: `holderDiffers` và bộ IN_USE, khác thì 409).
 */
export function plateChoiceOffered(
  line: Pick<ProductionOrderLine, "plate" | "plateHolderDiffers">,
) {
  return line.plateHolderDiffers === true && line.plate?.status === "IN_USE";
}

/** Làm khuôn mới chỉ khi còn đúng xưởng đã đọc (đổi xưởng thì BE chọn lại khuôn ở xưởng mới). */
const newPlatesAsked = (
  order: Pick<ProductionOrder, "workshopId">,
  values: Pick<ProductionOrderEditValues, "workshopId">,
  line: ProductionOrderEditValues["lines"][number],
) =>
  line.plateOffered &&
  line.plateAction === "NEW_AT_PRODUCER" &&
  values.workshopId === order.workshopId;

/**
 * Giá trị form đã kiểm → body `PUT` (BE `EditProductionOrderRequest`). `lines` chỉ gồm dòng đổi số thùng hoặc yêu cầu
 * đóng gói — BE: "only the lines to change". Lý do tắt duyệt mẫu chỉ gửi khi đang tắt.
 */
export function editBodyOf(
  order: ProductionOrder,
  values: ProductionOrderEditValues,
): EditInput["body"] {
  const original = new Map(order.lines.map((line) => [line.orderLineId, line]));
  const lines = values.lines
    .filter((line) => {
      const before = original.get(line.orderLineId);
      return (
        !before ||
        before.cartons !== Number(line.cartons) ||
        (before.packingRequirements ?? "") !== line.packingRequirements ||
        newPlatesAsked(order, values, line)
      );
    })
    .map((line) => ({
      orderLineId: line.orderLineId,
      cartons: Number(line.cartons),
      packingRequirements: line.packingRequirements || undefined,
      plateAction: newPlatesAsked(order, values, line) ? ("NEW_AT_PRODUCER" as const) : undefined,
    }));
  return {
    workshopId: values.workshopId === order.workshopId ? undefined : values.workshopId,
    needByDate: values.needByDate,
    note: values.note || undefined,
    sampleApprovalRequired: values.sampleApprovalRequired,
    sampleWaiverReason: values.sampleApprovalRequired
      ? undefined
      : values.sampleWaiverReason || undefined,
    lines,
  };
}

/** Lọc trong trang theo mã Đơn sản xuất hoặc SKU (BE danh sách không có tham số tìm kiếm). */
export function matchesProductionOrder(order: ProductionOrder, query: string): boolean {
  const q = query.trim().toUpperCase();
  if (!q) return true;
  return (
    order.code.toUpperCase().includes(q) ||
    order.lines.some((line) => line.sku.toUpperCase().includes(q))
  );
}

/**
 * BE trả 409 PRODUCTION_ORDER_EXCEEDS_SHORTAGE với message "…lacks N carton(s)…" (brief BE §3.5) — lấy N để báo tại
 * dòng. Không đọc được thì `null` (vẫn báo chung).
 */
export function shortageFromMessage(message: string | undefined): number | null {
  const match = message?.match(/lacks (\d+) carton/);
  return match ? Number(match[1]) : null;
}
