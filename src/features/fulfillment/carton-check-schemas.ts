/**
 * Trạm kiểm thùng & dán nhãn giao hàng — zod DTO, khớp BE `CartonCheckController` (4C-6, docs 08):
 * `CartonCheckQueueRowResponse` và `CartonCheckSessionResponse` (+ `Line`, `Carton`, `Shipment`, `PaymentDue`).
 *
 * BE bật Jackson `non_null` → field null bị BỎ khỏi JSON nên field tuỳ chọn khai `.nullish()`; kiểu nguyên thuỷ Java
 * (int, boolean) luôn có mặt nên giữ bắt buộc. `BigDecimal` về dạng số JSON. Enum khoan dung (`.catch("UNKNOWN")`):
 * giá trị BE thêm sau không làm hỏng cả phiên kiểm thùng.
 */

import { z } from "zod";

import {
  CARTON_API_STATUSES,
  CARTON_REMOVAL_REASONS,
  PACK_API_STATUSES,
  PACK_SHIPMENT_API_STATUSES,
} from "@/constants";

/** BE `ScanPreviewResponse.kind`. */
const SCAN_PREVIEW_KINDS = ["LPN", "LABEL"] as const;
import { bePageSchema } from "@/lib/api/page-schema";

const count = z.number().int().min(0);
const measure = z.number().nonnegative();

function tolerantEnum<const T extends readonly [string, ...string[]]>(values: T) {
  return z.enum([...values, "UNKNOWN"]).catch("UNKNOWN");
}

/** `PackStatus` của phiên kiểm thùng; giá trị lạ → UNKNOWN (không thao tác nào được mở). */
export const cartonCheckStatusSchema = tolerantEnum(PACK_API_STATUSES);

/* ── Hàng chờ ────────────────────────────────────────────────────────── */

/** BE `CartonCheckQueueRowResponse` — một đơn đã lấy hàng xong đang chờ ở khu xuất hàng (docs 08 §4.1 bước 1). */
export const beCartonCheckQueueRowSchema = z.object({
  taskId: z.string(),
  taskNumber: z.string().nullish(),
  orderId: z.string(),
  orderNumber: z.string().nullish(),
  warehouseId: z.string().nullish(),
  /** `PENDING` hoặc `IN_PROGRESS` (hoặc trạng thái đã lọc). */
  status: cartonCheckStatusSchema,
  pickedAt: z.string().nullish(),
  pickerName: z.string().nullish(),
  /** Người bắt đầu kiểm; vắng khi còn PENDING. */
  startedBy: z.string().nullish(),
  startedByName: z.string().nullish(),
  startedAt: z.string().nullish(),
  /** Thùng của phiên chưa bị loại; `checkedCount` = số thùng đã quét (kể cả đã dán nhãn), `labeledCount` = đã dán nhãn. */
  cartonCount: count,
  checkedCount: count,
  labeledCount: count,
  /** Shipment đã tạo (đơn giao nhiều đợt có nhiều). */
  shipmentCount: count,
  /** Lý do đơn đang treo (BE `HoldReason`, WF4-K2): đơn treo vẫn nằm trong hàng chờ; vắng khi không treo. */
  holdReason: z.string().nullish(),
});

export const beCartonCheckQueuePageSchema = bePageSchema(beCartonCheckQueueRowSchema);

/* ── Phiên kiểm thùng ────────────────────────────────────────────────── */

/** BE `CartonCheckSessionResponse.Line` — một dòng đơn và tiến độ kiểm / dán nhãn của nó. */
export const beCartonCheckLineSchema = z.object({
  orderLineId: z.string(),
  sku: z.string(),
  /** Số cái đợt giao của task còn cần của dòng. */
  wantedUnits: count,
  cartons: count,
  checkedCartons: count,
  labeledCartons: count,
  removedCartons: count,
  shippedCartons: count,
  /** Số cái trong các thùng đã dán nhãn (đã vào shipment hay chưa). */
  labeledUnits: count,
  /** Hoàn tất ngay lúc này sẽ để lại bao nhiêu — chỉ có nghĩa khi giao một phần. */
  missingUnits: count,
});

/** BE `CartonCheckSessionResponse.Carton` — MỘT thùng LPN: kiện giao (docs 08 BR-02). */
export const beCartonSchema = z.object({
  /** Vắng với thùng phiên chưa nhận (đọc trước khi bắt đầu). */
  packageId: z.string().nullish(),
  packageNo: z.number().int().positive(),
  labelCode: z.string().nullish(),
  /**
   * Mã nhãn vận chuyển `<labelCode>-V<labelVersion>` (vd `SO-20261126-000001-C3-V2`) — mã quét ở ô dưới của trạm kiểm
   * thùng và ở màn xếp xe (SPEC 02/12 §3, mục 6). Vắng khi chưa có nhãn.
   */
  labelBarcode: z.string().nullish(),
  lpn: z.string(),
  pickLineId: z.string().nullish(),
  orderLineId: z.string(),
  sku: z.string(),
  lotNumber: z.string().nullish(),
  /** Số cái chuẩn / thùng của SKU (docs 08 BR-02 — không mở thùng). */
  quantity: count,
  status: tolerantEnum(CARTON_API_STATUSES),
  checkedAt: z.string().nullish(),
  labeledAt: z.string().nullish(),
  /** 0 trước nhãn đầu; in lại tăng một và nhãn cũ vô hiệu (docs 08 BR-08). */
  labelVersion: count,
  /** Còn trong BE (mobile bản cũ vẫn quét); web không dùng — kiểm thùng giờ là in bộ mẫu in (BE-1, 04/12/2026). */
  labelVerified: z.boolean().catch(false).default(false),
  labelVerifiedAt: z.string().nullish(),
  /**
   * Thùng phải in (lại) nhãn trước "Đã kiểm thùng": nhãn kiểu cũ, hoặc phiên bản nhãn hiện tại chưa in (lần đầu, in lại,
   * đổi địa chỉ). BE cũ chưa trả → false.
   */
  needsReprint: z.boolean().catch(false).default(false),
  /** Lúc in phiên bản nhãn hiện tại; vắng / null khi chưa in. BE cũ chưa trả → vắng. */
  labelPrintedAt: z.string().nullish(),
  lengthCm: measure.nullish(),
  widthCm: measure.nullish(),
  heightCm: measure.nullish(),
  weightKg: measure.nullish(),
  /** Khối lượng quy đổi = D × R × C / hệ số (docs 08 BR-09). */
  dimWeightKg: measure.nullish(),
  rotatable: z.boolean(),
  shipmentId: z.string().nullish(),
  removalReason: z.enum(CARTON_REMOVAL_REASONS).nullish().catch(null),
  removalNote: z.string().nullish(),
});

/** BE `CartonCheckSessionResponse.Shipment` — shipment do một lần hoàn tất tạo ra. */
export const beCartonShipmentSchema = z.object({
  shipmentId: z.string(),
  /** `<số đơn>-S<n>`. */
  code: z.string(),
  status: tolerantEnum(PACK_SHIPMENT_API_STATUSES),
  packageCount: count,
  partial: z.boolean(),
  partialNote: z.string().nullish(),
  readyAt: z.string().nullish(),
});

/**
 * BE `CartonCheckSessionResponse.PaymentDue` — đợt thanh toán phải thu trước khi giao còn nợ (docs 08 BR-11): chỉ là
 * cảnh báo, bàn giao mới bị chặn. LƯU Ý: khác `FulfillmentTaskResponse.PaymentDue` (`amountDueBeforeHandover`) của câu
 * trả lời hoàn tất — ở đây field tên `amount`.
 */
export const beCartonPaymentDueSchema = z.object({
  amount: measure,
  currency: z.string(),
});

/**
 * BE `CartonCheckSessionResponse.PrintSet` — một lần in bộ mẫu in: lúc in, người in (tên hiển thị; vắng nếu không rõ) và
 * số nhãn. BE luôn gửi khoá `printSet` (lần in gần nhất, null khi chưa in); BE cũ không gửi → coi như chưa in.
 */
export const bePrintSetSchema = z.object({
  printedAt: z.string(),
  printedByName: z.string().nullish(),
  count: count,
});

/**
 * BE `ScanPreviewResponse` ("Thử quét", BE-1): `kind` UNKNOWN thì các field còn lại vắng. Giá trị `kind` lạ → UNKNOWN.
 * BE chỉ gửi field có giá trị (Jackson non_null).
 */
export const beScanPreviewSchema = z.object({
  kind: tolerantEnum(SCAN_PREVIEW_KINDS),
  code: z.string().nullish(),
  lpn: z.string().nullish(),
  labelCode: z.string().nullish(),
  scannedVersion: z.number().int().nullish(),
  currentVersion: z.number().int().nullish(),
  current: z.boolean().nullish(),
  orderNumber: z.string().nullish(),
  packageNo: z.number().int().nullish(),
  sku: z.string().nullish(),
  quantity: z.number().int().nullish(),
  cartonStatus: z.string().nullish(),
  shipmentCode: z.string().nullish(),
  loadCode: z.string().nullish(),
  inThisContext: z.boolean().catch(false).default(false),
});

/** BE `CartonCheckSessionResponse` — câu trả lời của start / session / carton-checks / carton-labels / reprint / removal. */
export const beCartonCheckSessionSchema = z.object({
  taskId: z.string(),
  taskNumber: z.string().nullish(),
  orderId: z.string(),
  orderNumber: z.string().nullish(),
  warehouseId: z.string().nullish(),
  status: cartonCheckStatusSchema,
  startedBy: z.string().nullish(),
  startedByName: z.string().nullish(),
  startedAt: z.string().nullish(),
  completedAt: z.string().nullish(),
  /** Đã có thùng dán nhãn: đơn không huỷ được, không đổi địa chỉ giao (docs 08 BR-04). */
  orderLocked: z.boolean(),
  lines: z.array(beCartonCheckLineSchema),
  cartons: z.array(beCartonSchema),
  shipments: z.array(beCartonShipmentSchema),
  paymentDue: beCartonPaymentDueSchema.nullish(),
  /** SKU chưa có quy cách thùng (kích thước / khối lượng): thùng của SKU này chưa dán nhãn được (docs 08 BR-07). */
  skusWithoutCartonSpec: z.array(z.string()),
  /** Số thùng chưa loại, chưa có nhãn — nút "In nhãn thùng mới (n)" (SPEC §3). BE cũ chưa trả → 0. */
  labelsToPrint: count.catch(0).default(0),
  /** Lý do đơn đang treo (BE `HoldReason`, WF4-K2); vắng khi không treo. Treo thì dán nhãn và hoàn tất bị chặn;
   * BE bỏ trường này ở phiên mở lại để thay thùng chuyến đã huỷ (RTM-RTDCANCEL) — ở đó dán nhãn / hoàn tất vẫn mở. */
  holdReason: z.string().nullish(),
  /** Lần in bộ mẫu in gần nhất; null / vắng = chưa in → "Đã kiểm thùng" bị chặn (`PACK_PRINT_SET_NOT_PRINTED`). */
  printSet: bePrintSetSchema.nullish(),
  /**
   * Lần in đã TẠO mẫu in hiện tại ("Tạo mẫu in" / "Tạo lại mẫu in"); các lần in sau đó là in lại cùng mẫu. null khi chưa
   * in hoặc mẫu đã cũ (anh chốt 05/12/2026). BE cũ không gửi → coi như chưa có.
   */
  printSetCreated: bePrintSetSchema.nullish(),
  /**
   * Mẫu in đã cũ: sau lần in cuối có thùng thêm, thùng bị loại hoặc nhãn in lại lên phiên bản mới → "Đã kiểm thùng" bị
   * chặn tới khi tạo lại (BE `PACK_PRINT_SET_STALE`). BE cũ không gửi → false.
   */
  printSetStale: z.boolean().catch(false).default(false),
  /** Mọi lần in bộ mẫu in của phiên, cũ trước (ai in, lúc nào, bao nhiêu nhãn). BE cũ không gửi → rỗng. */
  printSetHistory: z.array(bePrintSetSchema).catch([]).default([]),
});
