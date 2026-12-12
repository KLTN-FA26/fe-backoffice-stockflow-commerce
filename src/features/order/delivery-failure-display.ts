/**
 * Lô hàng hoàn về — selector hiển thị THUẦN của một ca (D58; §2.B, §4): nhãn trạng thái + tone, ngày cuối khách trả lời,
 * đủ hàng chưa, trạng thái phí giao lại, gợi ý lỡ chuyến. Không side effect; không suy luận ngoài trường BE trả.
 */

import {
  DELIVERY_FAILURE_CASE_LABELS,
  DELIVERY_FAILURE_CASE_STATUS_DISPLAY,
  DELIVERY_FAILURE_LABELS,
  FAILURE_CASE_LABELS,
} from "@/constants";
import { formatMoney } from "@/lib/format";
import { formatDate } from "@/lib/format/date";

import { isUndecidedCase } from "./delivery-failure-lifecycle";

import type { DeliveryFailureCase } from "./delivery-failure-schemas";
import type { Order } from "./types";

const S = DELIVERY_FAILURE_CASE_LABELS.status;
const TONE = DELIVERY_FAILURE_CASE_STATUS_DISPLAY;
const DAY_MS = 24 * 60 * 60 * 1000;

type DisplayCase = Pick<
  DeliveryFailureCase,
  | "status"
  | "closure"
  | "awaitingReceipt"
  | "awaitingDecision"
  | "releasedAt"
  | "failureReason"
  | "legacy"
>;

/**
 * Nhãn + tone (chuỗi status của `StatusDot`) — không thêm trạng thái mới vào status-map. Ca P7: nhãn theo docs 17 §5.7;
 * ca cũ D58: nhãn chi tiết §2.B.
 */
export function deliveryFailureCaseDisplay(failure: DisplayCase): { label: string; tone: string } {
  if (!failure.legacy) {
    return { label: FAILURE_CASE_LABELS.statuses[failure.status], tone: TONE[failure.status] };
  }
  switch (failure.status) {
    case "OPEN":
      if (failure.awaitingReceipt) return { label: S.awaitingReceipt, tone: TONE.AWAITING_RECEIPT };
      if (failure.awaitingDecision) return { label: S.awaitingDecision, tone: TONE.OPEN };
      return { label: S.strayRecord, tone: TONE.STRAY };
    case "REDELIVERY":
      return failure.releasedAt
        ? { label: S.redelivering, tone: TONE.REDELIVERY }
        : { label: S.redeliveryPending, tone: TONE.OPEN };
    case "AWAITING_CUSTOMER":
      return {
        label: FAILURE_CASE_LABELS.statuses.AWAITING_CUSTOMER,
        tone: TONE.AWAITING_CUSTOMER,
      };
    case "REDELIVERED":
      return { label: S.redelivered, tone: TONE.REDELIVERED };
    case "CANCELLED":
      if (failure.closure === "CANCELLED_BY_SALES") {
        return { label: S.terminated, tone: TONE.CANCELLED };
      }
      if (failure.closure === "RECORDED_ON_RETURN") {
        // LOST / DAMAGED (lỗi bên vận chuyển) giữ luật cũ; các mã khác: đơn có yêu cầu trả hàng / đã đóng phần còn lại (§4)
        const carrierFault =
          failure.failureReason === "LOST" || failure.failureReason === "DAMAGED";
        return {
          label: carrierFault ? S.recordedCarrierFault : S.recorded,
          tone: TONE.RECORDED_ON_RETURN,
        };
      }
      // BE chưa trả `closure` → nhãn trung tính, không đoán ai đóng
      return { label: DELIVERY_FAILURE_LABELS.statusLabels.CANCELLED, tone: TONE.CANCELLED };
    default:
      return { label: DELIVERY_FAILURE_LABELS.statusLabels.UNKNOWN, tone: TONE.UNKNOWN };
  }
}

/**
 * Ngày cuối khách được trả lời: BE trả `decisionDueAt` = ĐẦU ngày sau ngày cuối (giờ Việt Nam) → lùi một ngày rồi lấy ngày
 * theo Asia/Ho_Chi_Minh. Null / hỏng → null.
 */
export function decisionLastDay(decisionDueAt: string | null): string | null {
  if (!decisionDueAt) return null;
  const due = Date.parse(decisionDueAt);
  if (Number.isNaN(due)) return null;
  return formatDate(new Date(due - DAY_MS).toISOString());
}

/** Hàng giữ cho ca: đủ thì chờ kho release; thiếu thì chờ — KHÔNG giao lại một phần. */
export function caseStock(failure: Pick<DeliveryFailureCase, "lines">): {
  units: number;
  held: number;
} {
  return {
    units: failure.lines.reduce((sum, line) => sum + line.units, 0),
    held: failure.lines.reduce((sum, line) => sum + line.heldUnits, 0),
  };
}

/** Thùng đã mở, không nhập lại tồn (`condition` bắt đầu bằng `NOT_STOCKED`). */
export function notStockedCartons(failure: Pick<DeliveryFailureCase, "cartons">): number {
  return failure.cartons.filter((carton) => carton.condition?.startsWith("NOT_STOCKED")).length;
}

/**
 * Thùng kho đưa vào khu cách ly lúc nhập phiếu (`condition` bắt đầu bằng `QUARANTINED`, chốt 03/12/2026): vẫn là tồn
 * nhưng không chờ giao lại ở khu xuất — chuyến giao lại lấy bù từ kệ.
 */
export function quarantinedCartons(failure: Pick<DeliveryFailureCase, "cartons">): number {
  return failure.cartons.filter((carton) => carton.condition?.startsWith("QUARANTINED")).length;
}

const F = DELIVERY_FAILURE_CASE_LABELS.feeState;

/**
 * Dòng trạng thái phí giao lại theo `redeliveryFeeState` (đọc dễ dãi, KHÔNG suy từ trường khác). `laterCaseOpen`: đơn còn
 * ca khác `OPEN` / `REDELIVERY` — `DROPPED` lúc đó còn có thể đổi. Null = không có dòng (phí 0, chưa bàn giao, giá trị lạ).
 */
export function redeliveryFeeStateText(
  failure: Pick<DeliveryFailureCase, "redeliveryFeeState" | "redeliveryFeeTotal" | "failedTripFee">,
  currency: string,
  laterCaseOpen: boolean,
): string | null {
  const money = (amount: number | null) => (amount === null ? "—" : formatMoney(amount, currency));
  switch (failure.redeliveryFeeState) {
    case "PENDING":
      return F.PENDING(money(failure.redeliveryFeeTotal));
    case "CHARGED":
      return F.CHARGED(money(failure.failedTripFee ?? failure.redeliveryFeeTotal));
    case "DROPPED":
      return laterCaseOpen ? `${F.DROPPED} ${F.droppedMayChange}` : F.DROPPED;
    default:
      return null;
  }
}

/** Đơn còn ca khác chưa đóng (ca tiếp theo có thể đổi phí của chuyến trước). */
export function hasOtherUndecidedCase(
  failure: Pick<DeliveryFailureCase, "caseId">,
  cases: readonly Pick<DeliveryFailureCase, "caseId" | "status">[],
): boolean {
  return cases.some((other) => other.caseId !== failure.caseId && isUndecidedCase(other));
}

/**
 * Lỡ chuyến (vòng 3, §4): BE tự đưa ca `REDELIVERY` kèm đợt sau về `OPEN` khi xe chở đợt đi mà không mang hàng giao lại —
 * API không để lại dấu vết (§6.12). Tạm thời: ca chờ quyết mà đơn có lô khác đã bàn giao SAU lúc hàng về kho → hiện câu
 * giải thích chung.
 */
export function mayHaveMissedRide(
  failure: Pick<DeliveryFailureCase, "status" | "awaitingDecision" | "goodsBackAt" | "shipmentId">,
  order: Pick<Order, "shipments">,
): boolean {
  if (failure.status !== "OPEN" || !failure.awaitingDecision || !failure.goodsBackAt) return false;
  const back = Date.parse(failure.goodsBackAt);
  if (Number.isNaN(back)) return false;
  return order.shipments.some(
    (shipment) =>
      shipment.shipmentId !== failure.shipmentId &&
      shipment.handedOverAt !== null &&
      Date.parse(shipment.handedOverAt) > back,
  );
}

/**
 * Ghi chú quyết định có hiện không: BE cũ ghi câu hệ thống tiếng Anh vào `decisionNote` khi kho đóng ca lúc nhận hàng
 * (F-4 để null). `closure = RECORDED_ON_RETURN` không phải quyết định của người → không hiện.
 */
export function showsDecisionNote(
  failure: Pick<DeliveryFailureCase, "decisionNote" | "closure">,
): boolean {
  return !!failure.decisionNote && failure.closure !== "RECORDED_ON_RETURN";
}

/**
 * Phiếu nhập hàng hoàn của các ca giao kèm một đợt (§2.E mục 5): `redeliveryMode = WITH_NEXT_BATCH`, `travelsWithBatchId`
 * = id đợt, ca đang / đã giao lại. Ca hàng còn đang về (chưa có phiếu) không vào đây.
 */
export function ridersOfBatch(
  cases: readonly Pick<
    DeliveryFailureCase,
    "redeliveryMode" | "travelsWithBatchId" | "status" | "receiptNumber"
  >[],
  batchId: string,
): string[] {
  return cases
    .filter(
      (failure) =>
        failure.redeliveryMode === "WITH_NEXT_BATCH" &&
        failure.travelsWithBatchId === batchId &&
        (failure.status === "REDELIVERY" || failure.status === "REDELIVERED") &&
        failure.receiptNumber !== null,
    )
    .map((failure) => failure.receiptNumber ?? "");
}
