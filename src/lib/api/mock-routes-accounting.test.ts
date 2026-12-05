/**
 * Mock kế toán (K2, K5, K6 / K7; BE #646) — chạy qua axios thật + lớp api của các feature, nên kiểm luôn mock đúng hình BE
 * và lớp api parse được. Các số phải khớp nhau như ở BE: tuổi nợ = tổng của công nợ phải thu, trang chủ = công nợ phải
 * thu, sổ công nợ: đầu kỳ + nợ − có = cuối kỳ, và cuối kỳ hôm nay = tổng khách đang nợ.
 */

import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import {
  exportAccountingReport,
  getAccountingHome,
  getAgeing,
  getCustomerLedger,
  getReceiptsBook,
} from "@/features/accounting-report/api";
import {
  assignBankTransaction,
  getBankSummary,
  getBankTransaction,
  listBankTransactions,
  listMatchingInstallments,
} from "@/features/bank-transaction/api";
import { getDeliverySchedule } from "@/features/order/delivery-batch-api";
import { grantHandover, revokeHandover } from "@/features/order/handover-grant-api";
import { getInstallment, getReceipt, listReceivables } from "@/features/payment/api";
import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import { useAuthStore } from "@/lib/auth/auth-store";
import { listHandoverGrants } from "@/lib/references/handover-grants";

import { activateMockAdapter } from "./mock-adapter";
import { mockCustomerId } from "./mock-customer-store";
import { resetHandoverGrantMockStore } from "./mock-handover-grants";
import { mockBatchIdAt } from "./mock-order-delivery-schedule";
import { MOCK_BANK_TX, mockToday, resetPaymentMockStore } from "./mock-payment-store";
import { resetBankTransactionMockStore } from "./mock-routes-bank-transactions";
import { mockCustomerUuid } from "./mock-routes-orders-store";

const originalAdapter = api.defaults.adapter;
const ACCOUNTANT = "USER-ACC-01";
const SALES = "USER-SALE-01";
const CUS_0007 = mockCustomerUuid("CUS-0007");
const GRANTABLE_ORDER = "ORD-2026-0013";
const GRANTABLE_BATCH = mockBatchIdAt(GRANTABLE_ORDER, 1);
const SIGNING_ORDER = "ORD-2026-0014";

function actAs(userId: string) {
  useAuthStore.setState({
    user: {
      userId,
      fullName: userId === SALES ? "Phan Thị Ngọc" : "Bùi Thu Hà",
      email: "t@t.vn",
      roles: [],
      username: "t",
      status: "ACTIVE",
      lastLoginAt: null,
      mustChangePassword: false,
    },
    isAuthenticated: true,
    status: "authenticated",
  });
}

async function errorOf(promise: Promise<unknown>): Promise<ApiError> {
  try {
    await promise;
  } catch (error: unknown) {
    if (error instanceof ApiError) return error;
    throw error;
  }
  throw new Error("Expected request to fail");
}

const today = mockToday();
const monthStart = `${today.slice(0, 7)}-01`;
const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

beforeAll(() => {
  vi.spyOn(Math, "random").mockReturnValue(0.05);
  activateMockAdapter();
});
beforeEach(() => actAs(ACCOUNTANT));
afterEach(() => {
  resetPaymentMockStore();
  resetHandoverGrantMockStore();
  resetBankTransactionMockStore();
});
afterAll(() => {
  api.defaults.adapter = originalAdapter;
  vi.restoreAllMocks();
});

describe("công nợ phải thu, tuổi nợ và trang chủ khớp nhau", () => {
  it("tuổi nợ: dòng cộng lại bằng dòng tổng, và dòng tổng = tổng của công nợ phải thu", async () => {
    const [ageing, receivables] = await Promise.all([
      getAgeing({ page: 0, size: 50 }),
      listReceivables({ page: 0, size: 50 }),
    ]);
    const rows = ageing.rows.items;
    const total = ageing.totals[0]!;
    expect(rows.length).toBeGreaterThan(0);
    expect(sum(rows.map((r) => r.totalOwed))).toBe(total.totalOwed);
    expect(sum(rows.map((r) => r.overdue31To60))).toBe(total.overdue31To60);
    expect(sum(rows.map((r) => r.signingUnpaid))).toBe(total.signingUnpaid);
    const receivableTotal = receivables.totals[0]!;
    expect(receivableTotal.totalOwed).toBe(total.totalOwed);
    expect(receivableTotal.signingOverdue).toBe(total.signingOverdue);
    expect(receivableTotal.aging.d31to60).toBe(total.overdue31To60);
    expect(receivableTotal.customers).toBe(rows.length);
  });

  it("trang chủ: tuổi nợ = tổng công nợ phải thu; nợ cuối kỳ (tới hôm nay) = tổng khách đang nợ; đã thu = phiếu đã ghi trong kỳ", async () => {
    const [home, receivables, book] = await Promise.all([
      getAccountingHome({ from: monthStart, to: today }),
      listReceivables({ page: 0, size: 50 }),
      getReceiptsBook({ from: monthStart, to: today, page: 0, size: 50 }),
    ]);
    const flow = home.cashFlow.find((c) => c.currency === "VND")!;
    const buckets = home.overdueBuckets[0]!;
    const receivableTotal = receivables.totals[0]!;
    expect(buckets.overdue31To60).toBe(receivableTotal.aging.d31to60);
    expect(buckets.overdue).toBe(receivableTotal.overdue);
    expect(flow.periodEndTotalOwed).toBe(receivableTotal.totalOwed);
    // Phiếu SePay trả bớt đợt quá hạn của ORD-2026-0016 nằm trong tháng này
    expect(flow.collectedCount).toBeGreaterThan(0);
    expect(flow.collected).toBe(book.totals[0]!.recordedAmount);
    expect(flow.dueCounts.overdueSubset).toBeLessThanOrEqual(flow.dueCounts.dueIncludingOverdue);
  });
});

describe("sổ thu tiền", () => {
  it("kỳ mặc định có phiếu SePay; tổng chỉ tính phiếu đã ghi; phiếu đã huỷ vẫn liệt kê", async () => {
    const book = await getReceiptsBook({ from: "2026-10-01", to: today, page: 0, size: 50 });
    const voided = book.rows.items.find((r) => r.status === "VOIDED");
    expect(voided?.reference).toBe("FT26311999333");
    const recorded = book.rows.items.filter((r) => r.status === "RECORDED");
    expect(book.totals[0]!.recordedCount).toBe(recorded.length);
    expect(book.totals[0]!.recordedAmount).toBe(sum(recorded.map((r) => r.amount)));
    const sepay = book.rows.items.find((r) => r.reference === "FT26313123456");
    expect(sepay).toMatchObject({ source: "SEPAY", sepayId: "92704", customerCode: "CUS-0009" });
  });

  it("kỳ không có phiếu → bảng rỗng (không phải 404); kỳ sau hôm nay → 400; khách không có → 404", async () => {
    const empty = await getReceiptsBook({
      from: "2026-01-01",
      to: "2026-01-31",
      page: 0,
      size: 20,
    });
    expect(empty.rows.totalElements).toBe(0);
    expect(empty.totals).toEqual([]);
    const tomorrow = new Date(Date.parse(`${today}T00:00:00Z`) + 86_400_000)
      .toISOString()
      .slice(0, 10);
    expect(
      (await errorOf(getReceiptsBook({ from: monthStart, to: tomorrow, page: 0, size: 20 })))
        .status,
    ).toBe(400);
    const unknown = "00000000-0000-4000-8000-00000000ffff";
    expect(
      (await errorOf(getReceiptsBook({ customerId: unknown, page: 0, size: 20 } as never))).code,
    ).toBe("CUSTOMER_NOT_FOUND");
  });

  it("Sale (không có reporting-accounting) → 403; Excel cần EXPORT và trả tệp", async () => {
    const file = await exportAccountingReport("receipts-book", { from: monthStart, to: today });
    expect(file.fileName).toBe("receipts-book-mock.xlsx");
    actAs(SALES);
    expect((await errorOf(getAccountingHome({ from: monthStart, to: today }))).status).toBe(403);
  });
});

describe("sổ công nợ theo khách", () => {
  it("đầu kỳ + phát sinh nợ − phát sinh có = cuối kỳ; cuối kỳ hôm nay = tổng nợ của khách ở tuổi nợ", async () => {
    const [ledger, ageing] = await Promise.all([
      getCustomerLedger({ customerId: CUS_0007, from: "2026-10-16", to: today, page: 0, size: 50 }),
      getAgeing({ customerId: CUS_0007, page: 0, size: 5 }),
    ]);
    const balance = ledger.balances[0]!;
    expect(balance.opening + balance.debits - balance.credits).toBe(balance.closing);
    expect(balance.opening).toBeGreaterThan(0);
    expect(balance.closing).toBe(ageing.rows.items[0]!.totalOwed);
    const last = ledger.rows.items.at(-1)!;
    expect(last.runningBalance).toBe(balance.closing);
    expect(ledger.customerName).toBe("Bùi Thanh Hà");
  });

  it("khách của danh sách khách chưa có công nợ → sổ rỗng; id không có → 404 CUSTOMER_NOT_FOUND", async () => {
    const empty = await getCustomerLedger({
      customerId: mockCustomerId(1),
      from: monthStart,
      to: today,
      page: 0,
      size: 20,
    });
    expect(empty.rows.totalElements).toBe(0);
    expect(
      (
        await errorOf(
          getCustomerLedger({
            customerId: "00000000-0000-4000-8000-00000000ffff",
            from: monthStart,
            to: today,
            page: 0,
            size: 20,
          }),
        )
      ).code,
    ).toBe("CUSTOMER_NOT_FOUND");
  });
});

describe("cho giao trước (K5)", () => {
  it("đợt chỉ còn tiền trước giao của chính nó: cho được; Sale cho → hết chặn, đợt thanh toán mang lần cho phép; huỷ → cho được lại", async () => {
    actAs(SALES);
    const before = await getDeliverySchedule(GRANTABLE_ORDER);
    expect(before.batches[0]!.payment).toMatchObject({
      blocksHandover: true,
      handoverGrantable: true,
      dueBeforeHandover: 25_000_000,
    });
    const grant = await grantHandover({
      orderId: GRANTABLE_ORDER,
      batchId: GRANTABLE_BATCH,
      reason: "Khách quen",
    });
    expect(grant).toMatchObject({ live: true, batchSeq: 1, grantedByName: "Phan Thị Ngọc" });
    const after = (await getDeliverySchedule(GRANTABLE_ORDER)).batches[0]!.payment!;
    expect(after).toMatchObject({
      blocksHandover: false,
      handoverGranted: true,
      handoverGrantId: grant.id,
      handoverGrantable: false,
      dueBeforeHandover: 0,
    });
    // Tiền vẫn nợ: đợt thanh toán còn trong danh sách và mang id lần cho phép
    expect(after.installments?.[0]?.outstanding).toBe(25_000_000);
    expect((await getInstallment(`INST-${GRANTABLE_ORDER}-2`)).handoverGrantId).toBe(grant.id);
    actAs(ACCOUNTANT);
    const log = await listHandoverGrants({ page: 0, size: 20 });
    expect(log.items[0]).toMatchObject({ id: grant.id, orderNumber: GRANTABLE_ORDER, live: true });
    expect(log.totalElements).toBe(2);
    actAs(SALES);
    await revokeHandover({ orderId: GRANTABLE_ORDER, batchId: GRANTABLE_BATCH });
    expect((await getDeliverySchedule(GRANTABLE_ORDER)).batches[0]!.payment).toMatchObject({
      handoverGrantable: true,
      handoverGranted: false,
    });
  });

  it("còn tiền khi ký: không cho được, lệnh cho → 409 HANDOVER_GRANT_CONFLICT; nhật ký quá 200 → 400", async () => {
    actAs(SALES);
    const payment = (await getDeliverySchedule(SIGNING_ORDER)).batches[0]!.payment!;
    expect(payment.handoverGrantable).toBe(false);
    expect(payment.installments?.map((i) => i.milestone)).toContain("ON_SIGNING");
    const error = await errorOf(
      grantHandover({
        orderId: SIGNING_ORDER,
        batchId: mockBatchIdAt(SIGNING_ORDER, 1),
        reason: "Thử",
      }),
    );
    expect(error.code).toBe("HANDOVER_GRANT_CONFLICT");
    actAs(ACCOUNTANT);
    expect((await errorOf(listHandoverGrants({ page: 0, size: 201 }))).status).toBe(400);
  });
});

describe("giao dịch ngân hàng (K2)", () => {
  it("danh sách mới nhất trước, dòng tổng cùng bộ lọc; giao dịch đã ghi chỉ ra phiếu và đợt; phiếu chỉ ra giao dịch", async () => {
    const page = await listBankTransactions({ page: 0, size: 20 });
    const summary = await getBankSummary({});
    expect(summary.count).toBe(page.totalElements);
    expect(summary.totalAmount).toBe(sum(page.items.map((t) => t.amount)));
    const applied = await getBankTransaction(MOCK_BANK_TX.dat);
    expect(applied).toMatchObject({
      status: "APPLIED",
      receiptNumber: "FT26313123456",
      customerCode: "CUS-0009",
      installmentSeq: 1,
    });
    const receipt = await getReceipt(applied.receiptId!);
    expect(receipt).toMatchObject({
      bankTransactionId: MOCK_BANK_TX.dat,
      providerTransactionId: "92704",
    });
    const review = await listBankTransactions({ status: "NEEDS_REVIEW", page: 0, size: 20 });
    expect(review.items.map((t) => t.status)).toEqual(["NEEDS_REVIEW", "NEEDS_REVIEW"]);
  });

  it("gán giao dịch chờ xử lý vào đợt khớp đúng số tiền → phiếu thu mang mã ngân hàng, giao dịch thành Đã ghi", async () => {
    const waiting = (
      await listBankTransactions({ status: "NEEDS_REVIEW", page: 0, size: 20 })
    ).items.find((t) => t.reviewReason === "NO_INSTALLMENT_NAMED")!;
    const matches = await listMatchingInstallments({ amount: waiting.amount, customerId: null });
    const target = matches.items.find((i) => i.orderNumber === GRANTABLE_ORDER)!;
    const applied = await assignBankTransaction({
      id: waiting.id,
      body: {
        customerId: target.customerId,
        lines: [{ installmentId: target.installmentId, amount: waiting.amount }],
      },
    });
    expect(applied).toMatchObject({ status: "APPLIED", receiptNumber: waiting.bankReference });
    expect((await getInstallment(target.installmentId)).status).toBe("PAID");
  });
});
