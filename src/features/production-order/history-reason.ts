/**
 * Câu hệ thống ghi vào lịch sử / lý do huỷ, đóng của đơn sản xuất (BE `ProductionOrder#move`, tiếng Anh) → tiếng Việt.
 * PURE. Lý do người dùng gõ và câu FE chưa biết giữ nguyên văn, không bỏ trống.
 */

import {
  ORDER_CANCELLATION_REASON_LABELS,
  ORDER_REMAINDER_CLOSURE_HISTORY_REASON_LABELS,
  ORDER_REMAINDER_CLOSURE_LABELS,
  PRODUCTION_LABELS,
} from "@/constants";

const L = PRODUCTION_LABELS.detail.historyReasons;

const REASON_CODES: Readonly<Record<string, string>> = {
  ...ORDER_REMAINDER_CLOSURE_HISTORY_REASON_LABELS,
  ...ORDER_REMAINDER_CLOSURE_LABELS,
  ...ORDER_CANCELLATION_REASON_LABELS,
};

/** "CUSTOMER_REQUEST - Gọi xác nhận" → "Khách yêu cầu, Gọi xác nhận"; mã lạ giữ nguyên. */
function codedWhy(text: string | undefined): string | null {
  if (!text) return null;
  const [, code = "", note] = /^(\S+)(?: - ([\s\S]*))?$/.exec(text) ?? [null, text];
  const label = Object.hasOwn(REASON_CODES, code) ? REASON_CODES[code] : code;
  return note ? `${label}, ${note}` : (label ?? null);
}

const SENTENCES: readonly [RegExp, (match: RegExpExecArray) => string][] = [
  [/^Print sample round (\d+) uploaded$/, (m) => L.sampleUploaded(m[1] ?? "")],
  [/^Print sample round (\d+) approved by the customer$/, (m) => L.sampleApproved(m[1] ?? "")],
  [/^Goods arrived on receipt (\S+) before mass printing/, (m) => L.goodsBeforeStart(m[1] ?? "")],
  [/^Received in full on receipt (\S+)$/, (m) => L.receivedInFull(m[1] ?? "")],
  [/^Received in part on receipt ([^;\s]+)/, (m) => L.receivedInPart(m[1] ?? "")],
  [/^Replaces damaged cartons/, () => L.replacesDamaged],
  [
    /^Sales order (\S+) was cancelled(?:: ([\s\S]+))?$/,
    (m) => L.salesOrderCancelled(m[1] ?? "", codedWhy(m[2])),
  ],
  [
    /^Sales order (\S+) had its rest closed(?:: ([\s\S]+))?$/,
    (m) => L.salesOrderRestClosed(m[1] ?? "", codedWhy(m[2])),
  ],
  [/^The order is printed at warehouse (\S+) now/, (m) => L.warehouseMoved(m[1] ?? "")],
  [/^The make-up of shortfall card (\S+) was cancelled/, (m) => L.makeUpCancelled(m[1] ?? "")],
];

/** "Received in full on receipt GR-1" → "Nhập đủ theo phiếu GR-1". */
export function productionReasonText(reason: string): string {
  const text = reason.trim();
  for (const [pattern, translate] of SENTENCES) {
    const match = pattern.exec(text);
    if (match) return translate(match);
  }
  return text;
}
