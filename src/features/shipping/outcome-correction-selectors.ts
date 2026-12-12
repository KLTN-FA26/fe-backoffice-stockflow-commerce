/**
 * Shipping — hàm thuần của "Sửa kết quả giao" (P6; docs 09 §4.3 bước 10, §5.1; hợp đồng `P6-api-contract.md`): chiều sửa cho
 * phép, kết quả hiện hành, điền sẵn từng thùng, xem trước số thùng nhận, nhận ra lần sửa không đổi gì.
 */

import { CARTON_OUTCOMES, CARTON_REFUSAL_REASONS } from "@/constants";
import { PACK_SHIPMENT_STATUS } from "@/constants/statuses";

import type { CartonOutcome, CartonRefusalReason, DeliveryResult } from "@/constants";
import type { DeliveryRecordCarton, Shipment } from "./types";

const S = PACK_SHIPMENT_STATUS;

/**
 * Chiều sửa cho phép (09 §5.1, hợp đồng P6 §Sửa kết quả): đã giao ↔ có ngoại lệ ↔ giao thất bại mọi chiều, và có ngoại lệ → có
 * ngoại lệ (sửa từng thùng). `RETURNED`, lô chưa có kết quả: không sửa. Đơn đã hoàn tất / thùng đã nhập Hàng hoàn: BE từ chối
 * (409) — FE không biết trước. Mã kết quả là mã của form (`FAILED` = giao thất bại). Backend phải re-check.
 */
export const OUTCOME_CORRECTIONS: Readonly<Record<string, readonly DeliveryResult[]>> = {
  [S.DELIVERED]: ["DELIVERED_WITH_EXCEPTIONS", "FAILED"],
  [S.DELIVERED_WITH_EXCEPTIONS]: ["DELIVERED", "DELIVERED_WITH_EXCEPTIONS", "FAILED"],
  [S.DELIVERY_FAILED]: ["DELIVERED", "DELIVERED_WITH_EXCEPTIONS"],
};

export const correctionResults = (status: string): readonly DeliveryResult[] =>
  OUTCOME_CORRECTIONS[status] ?? [];

/** Mã kết quả của form → trạng thái gửi BE (`OutcomeCorrectionRequest.outcome`). */
export function outcomeOf(result: DeliveryResult) {
  return result === "FAILED" ? S.DELIVERY_FAILED : result;
}

/** Rỗng dùng chung (tham chiếu ổn định cho `useEffect` điền sẵn). */
const NO_CARTONS: readonly DeliveryRecordCarton[] = [];

export interface CurrentResult {
  status: string;
  cartons: readonly DeliveryRecordCarton[];
  received: number;
}

/**
 * Kết quả hiện hành: `deliveryRecord.current` (sau các lần sửa); chưa sửa / BE cũ → bản ghi của tài xế; lô giao trước P5 (không
 * bản ghi) → theo trạng thái lô (đã giao = mọi thùng nhận).
 */
export function currentResult(data: Pick<Shipment, "shipment" | "deliveryRecord">): CurrentResult {
  const { shipment, deliveryRecord: record } = data;
  if (record?.current) {
    const { status, cartons, receivedCartons } = record.current;
    return { status, cartons, received: receivedCartons };
  }
  if (record) {
    return { status: shipment.status, cartons: record.cartons, received: record.receivedCartons };
  }
  const received = shipment.status === S.DELIVERED ? shipment.packageCount : 0;
  return { status: shipment.status, cartons: NO_CARTONS, received };
}

const isOutcome = (value: string): value is CartonOutcome =>
  (CARTON_OUTCOMES as readonly string[]).includes(value);
const isRefusal = (value: string | null | undefined): value is CartonRefusalReason =>
  !!value && (CARTON_REFUSAL_REASONS as readonly string[]).includes(value);

/**
 * Bảng từng thùng điền sẵn từ kết quả hiện hành: thùng có trong kết quả giữ kết quả / lý do / ghi chú (lý do đã bỏ thì chọn
 * lại); thùng không có (giao đủ, thất bại không từng thùng) → "Nhận". Ảnh cũ không chép — chỉ ảnh mới gửi kèm.
 */
export function prefillCartons(
  cartons: readonly { packageId: string }[],
  current: readonly DeliveryRecordCarton[],
) {
  return cartons.map(({ packageId }) => {
    const now = current.find((c) => c.packageId === packageId);
    const outcome: CartonOutcome = now && isOutcome(now.outcome) ? now.outcome : "RECEIVED";
    const reason = outcome === "REFUSED" ? now?.refusalReason : undefined;
    return {
      packageId,
      outcome,
      refusalReason: isRefusal(reason) ? reason : undefined,
      photoUploadIds: [] as string[],
      note: now?.note ?? "",
    };
  });
}

/** Thùng đang "Từ chối" có ảnh trong kết quả hiện hành — giữ "Từ chối" thì không bắt chụp lại (BR-52). */
export const photosOnFile = (current: readonly DeliveryRecordCarton[]): string[] =>
  current.filter((c) => c.outcome === "REFUSED" && c.photos.length > 0).map((c) => c.packageId);

/** Số thùng nhận sau khi sửa (xem trước "Số thùng nhận: X → Y"): đã giao = mọi thùng, thất bại = 0, có ngoại lệ = thùng "Nhận". */
export function receivedAfter(
  result: DeliveryResult | undefined,
  cartons: readonly { outcome: string }[],
  total: number,
): number | null {
  if (result === "DELIVERED") return total;
  if (result === "FAILED") return 0;
  if (result === "DELIVERED_WITH_EXCEPTIONS") {
    return cartons.filter((c) => c.outcome === "RECEIVED").length;
  }
  return null;
}

/** Bộ thùng mới giống hệt bộ hiện hành (kết quả + lý do từ chối) — BE 400 DELIVERY_CORRECTION_NOTHING_CHANGED. */
export function sameCartonOutcomes(
  current: readonly { packageId: string; outcome: string; refusalReason?: string | null }[],
  next: readonly { packageId: string; outcome: string; refusalReason?: string | null }[],
): boolean {
  return next.every((carton) => {
    const now = current.find((c) => c.packageId === carton.packageId);
    if (!now || now.outcome !== carton.outcome) return false;
    return (
      carton.outcome !== "REFUSED" || (now.refusalReason ?? null) === (carton.refusalReason ?? null)
    );
  });
}
