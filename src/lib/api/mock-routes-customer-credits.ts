/**
 * Mock routes — Phần 8: số tiền phải trả khách của đơn, lựa chọn hoàn / khoản trừ, khoản trừ của khách (BE
 * `CustomerPayableController`, hợp đồng API P8 §C, §D):
 *   GET  /orders/{orderId}/payables                         4 số của phần hoàn + từng số phải trả khách
 *   POST /orders/{orderId}/payables/{payableId}/choice      Sale ghi lựa chọn (REFUND / CREDIT)
 *   GET  /customer-credits?customerId&status&sourceOrderId  danh sách khoản trừ
 *   GET  /customer-credits/summary?customerId               tổng còn lại
 *   GET  /customer-credits/{creditId}                       chi tiết + các lần dùng
 *   POST /customer-credits/{creditId}/refund-conversion     khách đổi ý
 * Phiếu thu đối trừ (`kind = OFFSET`) đi qua `POST /payment-receipts` của `mock-routes-payment.ts` → `recordOffset` ở đây.
 */

import {
  P8_PAYMENT_ERROR_MESSAGES as E,
  PAYABLE_CHOICE_REFUSALS,
} from "@/constants/labels-payment-credit";

import { registerMockRoute } from "./mock-adapter";
import {
  mockInstallments,
  mockOrderRefunds,
  nextMockPaymentId,
  outstandingOf,
  statusOf as installmentStatusOf,
} from "./mock-payment-store";
import { mockCustomerUuid } from "./mock-routes-orders-store";
import {
  bodyOf,
  fail,
  ok,
  optimisticLock,
  pageOf,
  pathParams,
  queryOf,
  text,
} from "./mock-route-utils";
import { can, forbidden } from "./mock-routes-payment";

import type { MockOrderRefund } from "./mock-payment-store";

interface MockPayable {
  payableId: string;
  orderId: string;
  orderNumber: string;
  /** GT-44 (hợp đồng API P8 §L2): FEE_CANCELLED — phần đã trả của phí giao lại bị huỷ khi rút quyết định. */
  sourceKind: "SETTLEMENT" | "REDUCTION" | "FAILURE_TERMINATION" | "FEE_CANCELLED";
  sourceLabel: string;
  sourceId: string;
  /** FAILURE_TERMINATION, FEE_CANCELLED: ca giao thất bại (mock không có ca → luôn null). */
  failureCaseId: string | null;
  amount: number;
  choice: "REFUND" | "CREDIT" | null;
  choiceSource: "SALES" | "CUSTOMER" | null;
  chosenAt: string | null;
  creditId: string | null;
  cancelled: boolean;
  createdAt: string;
  version: number;
}

interface MockCredit {
  creditId: string;
  code: string;
  customerId: string;
  sourceOrderId: string;
  sourceOrderNumber: string;
  sourceKind: MockPayable["sourceKind"];
  sourceLabel: string;
  payableId: string;
  currency: string;
  amount: number;
  refundedAmount: number;
  createdAt: string;
  refundedAt: string | null;
  version: number;
  uses: {
    receiptId: string;
    installmentId: string;
    amount: number;
    recordedAt: string;
    voidedAt: string | null;
  }[];
}

let payables: MockPayable[] | null = null;
let credits: MockCredit[] = [];

/**
 * Seed: mỗi lần tính có `refundable > 0` thành một số phải trả nguồn SETTLEMENT chưa chọn (như migration của BE), cộng
 * một lần bớt của khách CUS-0009 khách đã giữ làm khoản trừ — để đối trừ được vào đợt của ORD-2026-0013.
 * ASSUMPTION (mock-only): đơn nguồn ORD-2026-0011 không có trong kho đợt mock.
 */
function store(): MockPayable[] {
  if (payables) return payables;
  payables = mockOrderRefunds().flatMap((order) =>
    order.settlements
      .filter((s) => s.refundable > 0)
      .map((s) => ({
        payableId: `PAY-${s.settlementId}`,
        orderId: order.orderId,
        orderNumber: order.orderNumber,
        sourceKind: "SETTLEMENT" as const,
        sourceLabel: s.kind,
        sourceId: s.settlementId,
        failureCaseId: null,
        amount: s.refundable,
        choice: null,
        choiceSource: null,
        chosenAt: null,
        creditId: null,
        cancelled: false,
        createdAt: s.settledAt,
        version: 0,
      })),
  );
  const reduction: MockPayable = {
    payableId: "PAY-RED-ORD-2026-0011",
    orderId: "ORD-2026-0011",
    orderNumber: "ORD-2026-0011",
    sourceKind: "REDUCTION",
    sourceLabel: "REDUCTION",
    sourceId: "RED-ORD-2026-0011",
    failureCaseId: null,
    amount: 6_000_000,
    choice: "CREDIT",
    choiceSource: "CUSTOMER",
    chosenAt: "2026-12-02T03:00:00Z",
    creditId: "KT-CREDIT-1",
    cancelled: false,
    createdAt: "2026-12-01T03:00:00Z",
    version: 1,
  };
  payables.push(reduction);
  credits = [
    {
      creditId: "KT-CREDIT-1",
      code: "KT-000001",
      customerId: mockCustomerUuid("CUS-0009"),
      sourceOrderId: reduction.orderId,
      sourceOrderNumber: reduction.orderNumber,
      sourceKind: "REDUCTION",
      sourceLabel: "REDUCTION",
      payableId: reduction.payableId,
      currency: "VND",
      amount: 6_000_000,
      refundedAmount: 0,
      createdAt: "2026-12-02T03:00:00Z",
      refundedAt: null,
      version: 0,
      uses: [],
    },
  ];
  return payables;
}

const usedOf = (c: MockCredit) =>
  c.uses.filter((u) => !u.voidedAt).reduce((sum, u) => sum + u.amount, 0);
const remainingOf = (c: MockCredit) => Math.max(0, c.amount - usedOf(c) - c.refundedAmount);
const statusOf = (c: MockCredit) =>
  remainingOf(c) > 0 ? "OPEN" : c.refundedAmount > 0 ? "REFUNDED" : "USED";
const creditsOfOrder = (orderId: string) => (
  store(),
  credits.filter((c) => c.sourceOrderId === orderId)
);

/** Phần hoàn của đơn (BR-39): phải hoàn = các số còn hiệu lực; đã chuyển thành khoản trừ = khoản trừ − phần đổi ý. */
export function mockRefundStanding(orderId: string, refunded: number) {
  const refundable = store()
    .filter((p) => p.orderId === orderId && !p.cancelled)
    .reduce((sum, p) => sum + p.amount, 0);
  const credited = creditsOfOrder(orderId).reduce((sum, c) => sum + c.amount - c.refundedAmount, 0);
  return {
    refundable,
    refunded,
    credited,
    remaining: Math.max(0, refundable - refunded - credited),
  };
}

const summaryWire = (c: MockCredit) => ({
  creditId: c.creditId,
  code: c.code,
  amount: c.amount,
  usedAmount: usedOf(c),
  refundedAmount: c.refundedAmount,
  remaining: remainingOf(c),
  status: statusOf(c),
  createdAt: c.createdAt,
});

export function mockPayablesWire(orderId: string, refunded: number) {
  const s = mockRefundStanding(orderId, refunded);
  const ofOrder = creditsOfOrder(orderId);
  return {
    payables: store()
      .filter((p) => p.orderId === orderId)
      .map((p) => {
        const credit = ofOrder.find((c) => c.creditId === p.creditId);
        return {
          ...p,
          creditCode: credit?.code ?? null,
          creditedAmount: credit?.amount ?? null,
          canChooseCredit: p.choice !== "CREDIT" && !p.cancelled && s.remaining > 0,
        };
      }),
    credits: ofOrder.map(summaryWire),
  };
}

function creditWire(c: MockCredit, detail: boolean) {
  return {
    ...summaryWire(c),
    customerId: c.customerId,
    sourceOrderId: c.sourceOrderId,
    sourceOrderNumber: c.sourceOrderNumber,
    sourceKind: c.sourceKind,
    sourceLabel: detail ? c.sourceLabel : c.sourceKind,
    payableId: c.payableId,
    currency: c.currency,
    refundedAt: c.refundedAt,
    version: c.version,
    uses: detail
      ? c.uses.map((u) => {
          const i = mockInstallments().find((x) => x.installmentId === u.installmentId);
          return {
            ...u,
            receiptStatus: u.voidedAt ? "VOIDED" : "RECORDED",
            orderId: i?.orderId ?? "",
            orderNumber: i?.orderNumber ?? "",
            contractNumber: i?.contractNumber ?? null,
            installmentSeq: i?.seq ?? 0,
            installmentName: i?.name ?? null,
          };
        })
      : null,
  };
}

type Refunded = (orderId: string) => number;

function orderPayables(
  order: Pick<MockOrderRefund, "orderId" | "orderNumber" | "currency">,
  refunded: Refunded,
) {
  const r = refunded(order.orderId);
  return {
    orderId: order.orderId,
    orderNumber: order.orderNumber,
    currency: order.currency,
    ...mockRefundStanding(order.orderId, r),
    ...mockPayablesWire(order.orderId, r),
  };
}

const orderOf = (orderId: string) => {
  const own = mockOrderRefunds().find((o) => o.orderId === orderId);
  if (own) return own;
  const payable = store().find((p) => p.orderId === orderId);
  return payable ? { orderId, orderNumber: payable.orderNumber, currency: "VND" } : null;
};

function choose(
  orderId: string,
  payableId: string,
  body: Record<string, unknown>,
  refunded: Refunded,
) {
  const order = orderOf(orderId);
  if (!order) return fail(404, "NOT_FOUND", "No order");
  const payable = store().find((p) => p.payableId === payableId && p.orderId === orderId);
  if (!payable) return fail(404, "CUSTOMER_PAYABLE_NOT_FOUND", E.CUSTOMER_PAYABLE_NOT_FOUND ?? "");
  if (Number(body.version) !== payable.version) return optimisticLock();
  const choice = text(body.choice);
  if (choice !== "REFUND" && choice !== "CREDIT")
    return fail(400, "VALIDATION_FAILED", "choice is REFUND or CREDIT");
  const refuse = (reason: string) =>
    fail(
      409,
      "CUSTOMER_PAYABLE_CHOICE_NOT_ALLOWED",
      PAYABLE_CHOICE_REFUSALS[reason] ?? "",
      undefined,
      {
        reason,
      },
    );
  if (payable.choice === "CREDIT") return refuse("ALREADY_CREDIT");
  if (payable.cancelled) return refuse("CANCELLED");
  const standing = mockRefundStanding(orderId, refunded(orderId));
  if (choice === "CREDIT") {
    if (standing.remaining <= 0) return refuse("NOTHING_TO_REFUND");
    const credit: MockCredit = {
      creditId: nextMockPaymentId("KTC"),
      code: `KT-${String(credits.length + 1).padStart(6, "0")}`,
      customerId: mockOrderRefunds().find((o) => o.orderId === orderId)?.customerId ?? "",
      sourceOrderId: orderId,
      sourceOrderNumber: payable.orderNumber,
      sourceKind: payable.sourceKind,
      sourceLabel: payable.sourceLabel,
      payableId,
      currency: order.currency,
      // TT-19: chỉ phần còn phải hoàn của đơn
      amount: Math.min(payable.amount, standing.remaining),
      refundedAmount: 0,
      createdAt: new Date().toISOString(),
      refundedAt: null,
      version: 0,
      uses: [],
    };
    credits.push(credit);
    payable.creditId = credit.creditId;
  }
  Object.assign(payable, {
    choice,
    choiceSource: "SALES",
    chosenAt: new Date().toISOString(),
    version: payable.version + 1,
  });
  return ok(orderPayables(order, refunded));
}

/**
 * Phiếu đối trừ (BR-36): khoản trừ OPEN của đúng khách, đợt của đơn khác, ≤ còn lại và ≤ còn phải thu. TT-22 (hợp đồng
 * API P8 §L3): đợt có thể là khoản phí (phí huỷ, phí giao lại, phụ phí đổi địa chỉ) — không còn từ chối khoản phí.
 */
export function recordOffset(body: Record<string, unknown>) {
  store();
  const credit = credits.find((c) => c.creditId === text(body.customerCreditId));
  const lines = (Array.isArray(body.lines) ? body.lines : []) as {
    installmentId: string;
    amount: unknown;
  }[];
  const line = lines[0];
  if (!credit || credit.customerId !== text(body.customerId))
    return fail(404, "CUSTOMER_CREDIT_NOT_FOUND", E.CUSTOMER_CREDIT_NOT_FOUND ?? "");
  if (lines.length !== 1 || !line || body.reference)
    return fail(400, "VALIDATION_FAILED", "Offset shape");
  if (statusOf(credit) !== "OPEN")
    return fail(409, "CUSTOMER_CREDIT_NOT_OPEN", E.CUSTOMER_CREDIT_NOT_OPEN ?? "");
  const installment = mockInstallments().find((i) => i.installmentId === line.installmentId);
  if (!installment) return fail(404, "INSTALLMENT_NOT_FOUND", "No installment");
  if (installment.customerId !== credit.customerId)
    return fail(
      409,
      "INSTALLMENT_CUSTOMER_MISMATCH",
      "This installment belongs to another customer",
    );
  const status = installmentStatusOf(installment);
  if (status === "PAID" || status === "CANCELLED")
    return fail(409, "INSTALLMENT_NOT_PAYABLE", "This installment takes no more money");
  if (installment.orderId === credit.sourceOrderId)
    return fail(409, "OFFSET_RECEIPT_SELF", E.OFFSET_RECEIPT_SELF ?? "");
  const amount = Number(line.amount);
  if (amount > remainingOf(credit))
    return fail(
      409,
      "OFFSET_RECEIPT_EXCEEDS_CREDIT",
      E.OFFSET_RECEIPT_EXCEEDS_CREDIT ?? "",
      undefined,
      { remaining: remainingOf(credit) },
    );
  if (amount > outstandingOf(installment))
    return fail(409, "PAYMENT_RECEIPT_EXCEEDS_OUTSTANDING", "Exceeds outstanding");
  return { credit, installment, amount };
}

/** Sau khi lưu phiếu đối trừ: ghi lần dùng. Huỷ phiếu: khôi phục khoản trừ (docs 15 §4.4 bước 13a). */
export function noteOffsetUse(
  creditId: string,
  receiptId: string,
  installmentId: string,
  amount: number,
) {
  credits
    .find((c) => c.creditId === creditId)
    ?.uses.push({
      receiptId,
      installmentId,
      amount,
      recordedAt: new Date().toISOString(),
      voidedAt: null,
    });
}
export function restoreOffset(receiptId: string) {
  for (const c of credits)
    for (const u of c.uses) if (u.receiptId === receiptId) u.voidedAt = new Date().toISOString();
}

/** Khoản trừ còn lại của một khách (cột "Khoản trừ còn lại" của công nợ, TT-12). */
export function mockCreditRemainingOf(customerId: string): number {
  store();
  return credits
    .filter((c) => c.customerId === customerId)
    .reduce((sum, c) => sum + remainingOf(c), 0);
}

export function registerCustomerCreditMockRoutes(refunded: Refunded): void {
  registerMockRoute("GET", "/orders/:orderId/payables", async (config) => {
    if (!(await can("payment-refunds:READ"))) return forbidden();
    const order = orderOf(pathParams(config).orderId ?? "");
    return order ? ok(orderPayables(order, refunded)) : fail(404, "NOT_FOUND", "No order");
  });
  registerMockRoute("POST", "/orders/:orderId/payables/:payableId/choice", async (config) => {
    if (!(await can("sales-order-holds:UPDATE"))) return forbidden();
    const p = pathParams(config);
    return choose(p.orderId ?? "", p.payableId ?? "", bodyOf(config), refunded);
  });
  registerMockRoute("GET", "/customer-credits/summary", async (config) => {
    if (!(await can("payment-refunds:READ"))) return forbidden();
    const customerId = queryOf(config).get("customerId") ?? "";
    store();
    const open = credits.filter((c) => c.customerId === customerId && statusOf(c) === "OPEN");
    return ok({
      customerId,
      currency: "VND",
      openCount: open.length,
      remaining: mockCreditRemainingOf(customerId),
    });
  });
  registerMockRoute("GET", "/customer-credits", async (config) => {
    if (!(await can("payment-refunds:READ"))) return forbidden();
    const q = queryOf(config);
    store();
    const rows = credits
      .filter((c) => !q.get("customerId") || c.customerId === q.get("customerId"))
      .filter((c) => !q.get("status") || statusOf(c) === q.get("status"))
      .filter((c) => !q.get("sourceOrderId") || c.sourceOrderId === q.get("sourceOrderId"))
      .map((c) => creditWire(c, false));
    return ok(pageOf(rows, Number(q.get("page") ?? 0), Number(q.get("size") ?? 20)));
  });
  registerMockRoute("GET", "/customer-credits/:creditId", async (config) => {
    if (!(await can("payment-refunds:READ"))) return forbidden();
    store();
    const credit = credits.find((c) => c.creditId === pathParams(config).creditId);
    return credit
      ? ok(creditWire(credit, true))
      : fail(404, "CUSTOMER_CREDIT_NOT_FOUND", E.CUSTOMER_CREDIT_NOT_FOUND ?? "");
  });
  registerMockRoute("POST", "/customer-credits/:creditId/refund-conversion", async (config) => {
    if (!(await can("sales-order-holds:UPDATE"))) return forbidden();
    store();
    const credit = credits.find((c) => c.creditId === pathParams(config).creditId);
    if (!credit) return fail(404, "CUSTOMER_CREDIT_NOT_FOUND", E.CUSTOMER_CREDIT_NOT_FOUND ?? "");
    const body = bodyOf(config);
    if (Number(body.version) !== credit.version) return optimisticLock();
    if (statusOf(credit) !== "OPEN")
      return fail(409, "CUSTOMER_CREDIT_NOT_OPEN", E.CUSTOMER_CREDIT_NOT_OPEN ?? "");
    if (!text(body.reason)) return fail(400, "VALIDATION_FAILED", "reason is required");
    credit.refundedAmount += remainingOf(credit);
    credit.refundedAt = new Date().toISOString();
    credit.version += 1;
    return ok(creditWire(credit, true));
  });
}
