/**
 * Shipping — map errorCode BE → câu tiếng Việt, và phân loại lỗi cho màn quét / bàn giao (dữ liệu cũ → tải lại; lỗi
 * tạm thời → gửi lại cùng id; lô nào chặn bàn giao). Chặn cả xe (`LOAD_HANDOVER_BLOCKED`) ở `handover-blocks.ts`.
 */

import {
  SHIPPING_ERROR_MESSAGES,
  SHIPPING_WRONG_VEHICLE_MESSAGE,
  SHIPPING_WRONG_VEHICLE_NO_CODE_MESSAGE,
  UI_LABELS,
} from "@/constants";
import { FREIGHT_ERROR_MESSAGES } from "@/constants/labels-freight";
import { ApiError } from "@/lib/api/error";
import { parseLabelCode } from "@/lib/label-code";

type KnownErrorCode = Exclude<keyof typeof SHIPPING_ERROR_MESSAGES, "generic" | "shipmentRefused">;

function isKnownErrorCode(code: string): code is KnownErrorCode {
  return (
    code !== "generic" && code !== "shipmentRefused" && Object.hasOwn(SHIPPING_ERROR_MESSAGES, code)
  );
}

type FreightErrorCode = keyof typeof FREIGHT_ERROR_MESSAGES;

function isFreightErrorCode(code: string): code is FreightErrorCode {
  return Object.hasOwn(FREIGHT_ERROR_MESSAGES, code);
}

/** Lỗi của giá đặt xe / ngân sách chuyến (VC-11, VC-12; HOP-DONG-API §3.1) → câu tiếng Việt; mã khác → `undefined`. */
export function freightErrorMessage(error: unknown): string | undefined {
  return error instanceof ApiError && isFreightErrorCode(error.code)
    ? FREIGHT_ERROR_MESSAGES[error.code]
    : undefined;
}

/** BE 409 khi giá đặt vượt ngân sách chuyến từ ngưỡng trở lên mà chưa có lần duyệt cho phép (§1.10). */
export function isOverrunApprovalRequired(error: unknown): boolean {
  return error instanceof ApiError && error.code === "FREIGHT_OVERRUN_APPROVAL_REQUIRED";
}

/** Mã lô giao mà BE nêu tên trong lỗi bàn giao (`fieldErrors.shipmentCode`). */
export function shipmentCodeOf(error: unknown): string | undefined {
  return error instanceof ApiError ? error.fieldErrors?.shipmentCode : undefined;
}

/**
 * Chuyến nguyên xe: kiện đã được kế hoạch xếp lên xe khác → BE 409 PACKAGE_NOT_IN_LOAD kèm `vehicleSeq` và
 * `loadCode` của xe đúng (BE PR #162). Có số xe là đủ để nêu xe; thiếu `loadCode` thì bỏ phần mã chuyến.
 * Không có `vehicleSeq` → không nêu được xe → câu chung.
 */
export function wrongVehicleOf(error: unknown): { seq: string; loadCode?: string } | undefined {
  if (!(error instanceof ApiError) || error.code !== "PACKAGE_NOT_IN_LOAD") return undefined;
  const seq = error.fieldErrors?.vehicleSeq;
  return seq ? { seq, loadCode: error.fieldErrors?.loadCode || undefined } : undefined;
}

/** Hãng viết lý do dạng "406 INVALID_SERVICE_HOUR: Booking time not valid" (BE `AhamoveGateway`). */
const DESCRIBED_REFUSAL = /^\d{3}\s+[A-Z][A-Z0-9_]{2,63}(?::\s*([\s\S]*))?$/;

/**
 * Lý do hãng từ chối khi BE chưa dịch: bỏ phần "406 INVALID_SERVICE_HOUR" (không hiện mã thô — R7), giữ lời của hãng.
 * Rỗng khi hãng chỉ gửi mã.
 */
export function carrierRefusalWords(raw: string): string {
  const match = DESCRIBED_REFUSAL.exec(raw.trim());
  return match ? (match[1] ?? "").trim() : raw.trim();
}

/** Mã lỗi hãng mà BE đã dịch (BE PR #481: `fieldErrors[].code` giữ mã, câu nói kiểm gì / ai làm). */
export function carrierRefusalCode(error: unknown): string | undefined {
  return error instanceof ApiError && error.code === "CARRIER_BOOKING_FAILED"
    ? error.fieldCodes?.carrier
    : undefined;
}

/**
 * Câu tiếng Việt cho lỗi; BE nêu tên lô giao thì thêm tiền tố "Lô <mã>". BE gắn `shipmentCode` vào MỌI
 * lỗi phía đơn khi bàn giao (đơn huỷ, lô xung đột, vượt số lượng…): mã chưa biết mà có tên lô vẫn nói
 * được lô nào bị chặn, kèm lý do chung.
 */
export function shippingErrorMessage(error: unknown, scannedCode?: string): string {
  if (!(error instanceof ApiError)) return SHIPPING_ERROR_MESSAGES.generic;
  const wrongVehicle = wrongVehicleOf(error);
  if (wrongVehicle) {
    return wrongVehicle.loadCode
      ? SHIPPING_WRONG_VEHICLE_MESSAGE.replace("{seq}", wrongVehicle.seq).replace(
          "{code}",
          wrongVehicle.loadCode,
        )
      : SHIPPING_WRONG_VEHICLE_NO_CODE_MESSAGE.replace("{seq}", wrongVehicle.seq);
  }
  // Hãng từ chối tạo đơn: BE gửi lý do ở `fieldErrors.carrier`. Mã hãng BE biết thì câu đã là lời hướng dẫn tiếng Việt
  // (kiểm gì, ai làm) — hiện nguyên văn, không thêm tiền tố, không lặp mã. Mã lạ: lời của hãng, bỏ phần mã thô.
  if (error.code === "CARRIER_BOOKING_FAILED" && error.fieldErrors?.carrier) {
    if (carrierRefusalCode(error)) return error.fieldErrors.carrier;
    const words = carrierRefusalWords(error.fieldErrors.carrier);
    return words
      ? `${SHIPPING_ERROR_MESSAGES.CARRIER_BOOKING_FAILED} Lý do hãng nêu: ${words}`
      : SHIPPING_ERROR_MESSAGES.CARRIER_BOOKING_FAILED;
  }
  const label = labelErrorMessage(error, scannedCode);
  if (label) return label;
  const freight = freightErrorMessage(error);
  if (freight) return freight;
  const shipmentCode = shipmentCodeOf(error);
  if (!isKnownErrorCode(error.code)) {
    return shipmentCode
      ? `Lô ${shipmentCode}: ${SHIPPING_ERROR_MESSAGES.shipmentRefused}`
      : SHIPPING_ERROR_MESSAGES.generic;
  }
  const message = SHIPPING_ERROR_MESSAGES[error.code];
  return shipmentCode ? `Lô ${shipmentCode}: ${message}` : message;
}

/** `details.<key>` dạng chuỗi / số của lỗi BE; thiếu → undefined (không bịa). */
function detailText(error: ApiError, key: string): string | undefined {
  const value: unknown = error.details?.[key];
  if (typeof value === "string" && value.trim()) return value.trim();
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return undefined;
}

/**
 * Lỗi nhãn vận chuyển có dữ kiện (SPEC 02/12 §1.2, §1.5): `LABEL_VOIDED` (`details.currentVersion`) →
 * "Nhãn cũ (v{x}). Dùng nhãn mới v{y}, bóc nhãn cũ."; `HANDOVER_LABEL_RESCAN_NEEDED` (`details.labelCodes[]`) →
 * "Còn {n} thùng in lại nhãn chưa quét trên xe: …". `scannedCode` = mã vừa quét (lấy số phiên bản nhãn cũ).
 */
export function labelErrorMessage(error: unknown, scannedCode?: string): string | undefined {
  if (!(error instanceof ApiError)) return undefined;
  const M = UI_LABELS.shipping.labelErrors;
  if (error.code === "LABEL_VOIDED") {
    const current = detailText(error, "currentVersion");
    const old = scannedCode ? parseLabelCode(scannedCode)?.version : undefined;
    if (current && old !== undefined) return M.voidedWithVersions(String(old), current);
    return current ? M.voidedWithCurrent(current) : M.voidedGeneric;
  }
  if (error.code === "HANDOVER_LABEL_RESCAN_NEEDED") {
    const raw: unknown = error.details?.labelCodes;
    const codes = Array.isArray(raw)
      ? raw.filter((item): item is string => typeof item === "string")
      : [];
    return codes.length > 0
      ? M.rescanNeeded(codes.length, codes.join(", "))
      : M.rescanNeededGeneric;
  }
  return undefined;
}

/** Lỗi dỡ kiện: 409 PACKAGE_NOT_IN_LOAD ở đây nghĩa là kiện không nằm trong danh sách cần dỡ của xe này. */
export function unloadErrorMessage(error: unknown): string {
  return error instanceof ApiError && error.code === "PACKAGE_NOT_IN_LOAD"
    ? UI_LABELS.shipping.ftl.unload.notPending
    : shippingErrorMessage(error);
}

/** Mã lỗi cho biết dữ liệu hiển thị đã cũ (người khác đã đổi chuyến / lô) → tải lại. */
const STALE_CODES: ReadonlySet<string> = new Set([
  "INVALID_LOAD_TRANSITION",
  // BE PR #162: kế hoạch đã đổi trạng thái / còn kiện cần dỡ mà màn chưa thấy → tải lại chuyến
  "INVALID_LOAD_PLAN_TRANSITION",
  "LOAD_UNLOAD_PENDING",
  "LOAD_PLAN_VEHICLE_DISPATCHED",
  "OPTIMISTIC_LOCK",
  "LOAD_NOT_FULLY_LOADED",
  "LOAD_EMPTY",
  "LOAD_NOT_FOUND",
  "SHIPMENT_NOT_FOUND",
  "SHIPMENT_STATE_CONFLICT",
  "SHIPMENT_ON_ANOTHER_LOAD",
  "SHIPMENT_NOT_FOR_LOAD",
  "PACKAGE_NOT_READY",
  "CARRIER_INACTIVE",
  // Mã vận đơn / đặt xe: chuyến đã đổi ở nơi khác (webhook điền mã, người khác đặt xe) → tải lại
  "CARRIER_BOOKING_IN_PROGRESS",
  "WAYBILL_FROM_CARRIER_API",
  // WF4-DRIVER: tên tài xế vừa bị xoá / chưa có ở nơi khác → tải lại để ô nhập tài xế hiện trong hộp thoại bàn giao
  "LOAD_DRIVER_MISSING",
]);

/** Trạng thái chuyến / lô đã đổi ở nơi khác (máy quét khác, người khác bàn giao) → tải lại. */
export function isStaleLoadError(error: unknown): boolean {
  return error instanceof ApiError && STALE_CODES.has(error.code);
}

/**
 * Lỗi tạm thời: yêu cầu có thể ĐÃ tới BE (mất mạng, 5xx, phản hồi sai hợp đồng). Quét lại cùng mã thì
 * dùng lại `scanId` — BE trả đúng kết quả lần trước thay vì ghi hai lần. Lỗi 4xx là câu trả lời dứt
 * khoát → lần quét sau dùng `scanId` mới.
 */
export function isTransientError(error: unknown): boolean {
  return !(error instanceof ApiError) || error.status === 0 || error.status >= 500;
}

/**
 * Lỗi làm mọi mã còn trong hàng đợi quét chắc chắn thất bại theo cùng một cách (chuyến không còn
 * LOADING / không còn tồn tại, mất quyền, mất mạng) → dừng hàng đợi thay vì gửi tiếp từng mã.
 */
export function isScanQueueFatal(error: unknown): boolean {
  if (!(error instanceof ApiError)) return true;
  return (
    error.status === 0 ||
    error.status === 401 ||
    error.status === 403 ||
    ["INVALID_LOAD_TRANSITION", "LOAD_NOT_FOUND", "OUT_OF_DATA_SCOPE"].includes(error.code)
  );
}

/** Lô giao chặn việc bàn giao cả chuyến (BE `DispatchService.handOver` nêu tên lô). */
export interface HandoverRefusal {
  code: string;
  shipmentCode?: string;
  message: string;
}

/**
 * Lỗi bàn giao có nêu tên lô (`fieldErrors.shipmentCode`) → dữ liệu để đánh dấu đúng lô trên màn chuyến.
 * BE gắn tên lô vào mọi từ chối phía đơn nên không giới hạn theo mã lỗi; chỉ lỗi KHÔNG nêu lô (hết hạn
 * khoá, chưa ký…) mới không đánh dấu lô nào.
 */
export function handoverRefusalOf(error: unknown): HandoverRefusal | undefined {
  if (!(error instanceof ApiError)) return undefined;
  const shipmentCode = shipmentCodeOf(error);
  if (!shipmentCode) return undefined;
  return { code: error.code, shipmentCode, message: shippingErrorMessage(error) };
}
