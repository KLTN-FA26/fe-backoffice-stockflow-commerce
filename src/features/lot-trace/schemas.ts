/**
 * Truy xuất lô — schema tại biên API (BE `inventory` `LotTraceController`, `/inventory/lots`).
 *
 * HOP-DONG-API-1 chỉ chốt tham số mới `orderId` (§C-L L-1); hình dạng `LotTraceResponse(lot, balances, holds, orders)`
 * và các dòng của danh sách / sổ biến động KHÔNG có trong hợp đồng. Tên trường dưới đây lấy theo khảo sát R3 §6 (đọc code
 * BE: Lot — nguồn gốc PRODUCTION_ORDER/UNTRACED, đã nhập / còn / còn trống / đang giữ, Đơn sản xuất, kho nhận; Balance —
 * `hiddenDuringCount`; Hold; OrderLeg — đã lấy / đã trả lại kệ) và **phải đối chiếu với `LotTraceController` /
 * `LotTraceResponse` trước khi gộp** (xem báo cáo A9). Mọi trường ngoài khoá chính là `.nullish()`, enum tolerant, để một
 * tên lệch chỉ làm trống ô chứ không làm hỏng trang.
 */

import { z } from "zod";

import { bePageSchema } from "@/lib/api/page-schema";

import { LOT_ORIGINS } from "./labels";

const originSchema = z
  .union([z.enum(LOT_ORIGINS), z.string().transform(() => "UNKNOWN" as const)])
  .nullish()
  .transform((origin) => origin ?? "UNKNOWN");

const qty = z.number().nullish();

/** Một lô (dòng của danh sách và phần `lot` của chi tiết). `lotId` là tên dự phòng của `id`. */
export const lotSchema = z
  .object({
    id: z.string().nullish(),
    lotId: z.string().nullish(),
    lotNumber: z.string(),
    sku: z.string().nullish(),
    origin: originSchema,
    productionOrderId: z.string().nullish(),
    productionOrderCode: z.string().nullish(),
    receivingWarehouseId: z.string().nullish(),
    receivingWarehouseName: z.string().nullish(),
    firstReceivedAt: z.string().nullish(),
    received: qty,
    onHand: qty,
    available: qty,
    held: qty,
  })
  .transform(({ lotId, ...lot }) => ({ ...lot, id: lot.id ?? lotId ?? "" }))
  .refine((lot) => lot.id !== "", "Lô thiếu id");

/** Tồn của lô tại một vị trí; số lượng bị ẩn khi vị trí đang kiểm kê (`hiddenDuringCount`, SCRUM-146). */
export const lotBalanceSchema = z.object({
  warehouseId: z.string().nullish(),
  warehouseName: z.string().nullish(),
  locationCode: z.string().nullish(),
  stockStatus: z.string().nullish(),
  quantity: qty,
  hiddenDuringCount: z.boolean().nullish(),
});

/** Khoản đang giữ cho một đơn. */
export const lotHoldSchema = z.object({
  orderId: z.string().nullish(),
  orderNumber: z.string().nullish(),
  warehouseName: z.string().nullish(),
  quantity: qty,
});

/** Đơn đã lấy hàng của lô: số đã lấy khỏi kệ và số đã trả lại kệ (BE không có trạng thái giao). */
export const lotOrderLegSchema = z.object({
  orderId: z.string().nullish(),
  orderNumber: z.string().nullish(),
  picked: qty,
  putBack: qty,
});

export const lotTraceSchema = z.object({
  lot: lotSchema,
  balances: z
    .array(lotBalanceSchema)
    .nullish()
    .transform((v) => v ?? []),
  holds: z
    .array(lotHoldSchema)
    .nullish()
    .transform((v) => v ?? []),
  orders: z
    .array(lotOrderLegSchema)
    .nullish()
    .transform((v) => v ?? []),
});

export const lotPageSchema = bePageSchema(lotSchema);

/** Một dòng sổ của lô (`GET /inventory/lots/{lotId}/movements`). `quantity` là tên dự phòng của `units`. */
export const lotMovementSchema = z
  .object({
    id: z.string().nullish(),
    movementId: z.string().nullish(),
    occurredAt: z.string(),
    movementType: z.string().nullish(),
    units: qty,
    quantity: qty,
    lpn: z.string().nullish(),
    fromLocation: z.string().nullish(),
    toLocation: z.string().nullish(),
    referenceType: z.string().nullish(),
    referenceId: z.string().nullish(),
  })
  .transform(({ movementId, quantity, ...m }) => ({
    ...m,
    id: m.id ?? movementId ?? `${m.occurredAt}-${m.lpn ?? ""}`,
    units: m.units ?? quantity ?? null,
  }));

/** Sổ biến động: trang BE (`PageResponse`) hoặc danh sách thẳng — chuẩn hoá thành trang. */
export const lotMovementPageSchema = z
  .union([bePageSchema(lotMovementSchema), z.array(lotMovementSchema)])
  .transform((value) =>
    Array.isArray(value)
      ? {
          items: value,
          page: 0,
          size: Math.max(1, value.length),
          totalElements: value.length,
          totalPages: value.length ? 1 : 0,
          hasNext: false,
          hasPrevious: false,
        }
      : value,
  );
