/**
 * Mock kế toán (K2, K5; BE #646) — chạy qua axios thật + lớp api của các feature, nên kiểm luôn mock đúng hình BE và lớp
 * api parse được.
 */

import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import {
  assignBankTransaction,
  getBankSummary,
  getBankTransaction,
  listBankTransactions,
  listMatchingInstallments,
} from "@/features/bank-transaction/api";
import { getDeliverySchedule } from "@/features/order/delivery-batch-api";
import { grantHandover, revokeHandover } from "@/features/order/handover-grant-api";
import { getInstallment, getReceipt } from "@/features/payment/api";
import { fetchFinanceOverview, listFinanceInstallments } from "@/features/reporting/finance-api";
import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import { useAuthStore } from "@/lib/auth/auth-store";
import { listHandoverGrants } from "@/lib/references/handover-grants";

import { activateMockAdapter } from "./mock-adapter";
import { resetHandoverGrantMockStore } from "./mock-handover-grants";
import { mockBatchIdAt } from "./mock-order-delivery-schedule";
import { MOCK_BANK_TX, mockToday, resetPaymentMockStore } from "./mock-payment-store";
import { resetBankTransactionMockStore } from "./mock-routes-bank-transactions";

const originalAdapter = api.defaults.adapter;
const ACCOUNTANT = "USER-ACC-01";
const SALES = "USER-SALE-01";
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
    // JSON gốc SePay đi kèm chi tiết (không có endpoint /raw riêng)
    expect(applied.raw).toContain('"id":92704');
    const receipt = await getReceipt(applied.receiptId!);
    expect(receipt.bankTransaction).toMatchObject({
      id: MOCK_BANK_TX.dat,
      providerTransactionId: "92704",
    });
    // Tổng tiền về chỉ đếm tiền vào: lọc tiền ra → 0, cả hai chiều = như mặc định
    expect((await getBankSummary({ direction: "OUT" })).count).toBe(0);
    expect((await getBankSummary({ direction: "ALL" })).count).toBe(summary.count);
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

describe("màn tài chính (BE #646 thêm ba con số)", () => {
  it("mỗi ô bằng tổng danh sách của tập đợt của nó; quá hạn nằm trong 'đến hạn'; DSO có khi kỳ tới hôm nay", async () => {
    const today = mockToday();
    const range = { from: `${today.slice(0, 7)}-01`, to: today };
    const overview = await fetchFinanceOverview(range);
    for (const [set, tile] of [
      ["OPEN", overview.open],
      ["OVERDUE", overview.overdue],
      ["DUE_SOON", overview.dueSoon],
      ["DUE_30", overview.dueNext30!],
      ["DUE_OR_OVERDUE", overview.dueOrOverdue!],
    ] as const) {
      const rows = await listFinanceInstallments({ set, page: 0, size: 500 });
      expect(rows.totals).toEqual({
        amount: tile.amount,
        items: tile.items,
        customers: tile.customers,
      });
    }
    const overdueIds = (
      await listFinanceInstallments({ set: "OVERDUE", page: 0, size: 500 })
    ).items.map((r) => r.id);
    const dueIds = new Set(
      (await listFinanceInstallments({ set: "DUE_OR_OVERDUE", page: 0, size: 500 })).items.map(
        (r) => r.id,
      ),
    );
    expect(overdueIds.every((id) => dueIds.has(id))).toBe(true);
    expect(overview.dueNext30!.amount).toBeGreaterThanOrEqual(overview.dueSoon.amount);
    if (overview.dso!.raised.amount > 0) expect(overview.dso!.days).not.toBeNull();
  });

  it("kỳ đã qua: DSO null (số còn phải thu là của hôm nay); Sale không có reporting-finance → 403", async () => {
    const overview = await fetchFinanceOverview({ from: "2026-01-01", to: "2026-01-31" });
    expect(overview.dso!.days ?? null).toBeNull();
    actAs(SALES);
    expect(
      (await errorOf(fetchFinanceOverview({ from: "2026-01-01", to: "2026-01-31" }))).status,
    ).toBe(403);
  });
});
