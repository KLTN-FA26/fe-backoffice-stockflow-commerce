/**
 * Mock Phần 8 (hợp đồng API P8 §C – §E) qua axios thật + lớp api của `features/payment`: khoản trừ seed của CUS-0009 đối trừ
 * vào đợt của đơn khác, huỷ phiếu đối trừ khôi phục khoản trừ; đơn nguồn thấy số đã chuyển thành khoản trừ.
 */

import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { recordOffsetReceipt, voidReceipt } from "@/features/payment/api";
import {
  getCustomerCredit,
  getOrderPayables,
  listCustomerCredits,
} from "@/features/payment/credit-api";
import { api } from "@/lib/api/client";
import { useAuthStore } from "@/lib/auth/auth-store";

import { activateMockAdapter } from "./mock-adapter";
import { mockCustomerUuid } from "./mock-routes-orders-store";

const originalAdapter = api.defaults.adapter;

beforeAll(() => {
  vi.spyOn(Math, "random").mockReturnValue(0.05);
  activateMockAdapter();
});
beforeEach(() =>
  useAuthStore.setState({
    user: {
      userId: "USER-ACC-01",
      fullName: "T",
      email: "t@t.vn",
      roles: [],
      username: "t",
      status: "ACTIVE",
      lastLoginAt: null,
      mustChangePassword: false,
    },
    isAuthenticated: true,
    status: "authenticated",
  }),
);
afterAll(() => {
  api.defaults.adapter = originalAdapter;
  vi.restoreAllMocks();
});

const customerId = mockCustomerUuid("CUS-0009");

describe("mock khoản trừ / phiếu đối trừ", () => {
  it("offsets the seeded credit into another order's installment, then a void gives it back", async () => {
    const [credit] = (await listCustomerCredits({ customerId, status: "OPEN" })).items;
    if (!credit) throw new Error("seed credit");
    const receipt = await recordOffsetReceipt({
      customerId,
      customerCreditId: credit.creditId,
      installmentId: "INST-ORD-2026-0013-4",
      amount: "1000000",
      note: "",
    });
    expect(receipt.kind).toBe("OFFSET");
    expect(receipt.reference).toBeUndefined();
    const used = await getCustomerCredit(credit.creditId);
    expect(used.remaining).toBe(credit.remaining - 1_000_000);
    expect(used.uses?.[0]?.orderNumber).toBe("ORD-2026-0013");

    await voidReceipt({ id: receipt.receiptId, reason: "Nhầm đợt", holdOrders: false });
    expect((await getCustomerCredit(credit.creditId)).remaining).toBe(credit.remaining);
  });

  it("the source order shows the sum kept as a credit: credited, nothing left to refund", async () => {
    const [credit] = (await listCustomerCredits({ customerId })).items;
    if (!credit) throw new Error("seed credit");
    const owed = await getOrderPayables(credit.sourceOrderId);
    expect(owed.credited).toBe(credit.amount);
    expect(owed.remaining).toBe(0);
    expect(owed.payables[0]).toMatchObject({
      choice: "CREDIT",
      creditCode: credit.code,
      canChooseCredit: false,
    });
  });
});
