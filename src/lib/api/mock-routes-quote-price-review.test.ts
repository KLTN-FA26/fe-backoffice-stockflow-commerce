/**
 * Mock duyệt giá báo giá (kltn-docs 14 BR-10, 13 BR-04 sửa ngày 2026-11-26) — chạy qua axios thật + lớp api của
 * `features/quote` / `features/standard-price`, nên kiểm luôn hình response parse được bằng zod của màn hình. Giá riêng
 * của khách demo cho `LY-GIAY-DEMO-12OZ-XANH`: 20/50/100 thùng = 1.250/1.150/1.050 đ; giá chuẩn của quy cách
 * `LY-GIAY-DEMO-12OZ`: 10/20/50/100 thùng = 1.300/1.250/1.150/1.050 đ; ngưỡng 10%.
 */

import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import {
  cancelQuote,
  createQuote,
  getQuote,
  listQuotes,
  sendQuote,
  updateQuote,
} from "@/features/quote/api";
import {
  approveQuotePrice,
  getPriceReviewMargins,
  rejectQuotePrice,
  withdrawQuotePriceReview,
} from "@/features/quote/price-review-api";
import { estimateShippingBudget } from "@/features/quote/shipping-estimate-api";
import {
  createStandardPrice,
  deleteStandardPrice,
  listStandardPrices,
  updateStandardPrice,
} from "@/features/standard-price/api";
import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import { useAuthStore } from "@/lib/auth/auth-store";

import { resetWf02OrderMockStore } from "./mock-contract-orders";
import { resetMockCosts, saveMockCostSheet } from "./mock-cost-store";
import { activateMockAdapter } from "./mock-adapter";
import { customerAddresses } from "./mock-quote-address-book";
import { addMockMergeAsk } from "./mock-quote-amendment-store";
import { WF02_DEMO_CUSTOMER_ID, WF02_USERS, XANH_SKU, addDays, vnDay } from "./mock-quote-seed";
import { resetQuoteMockStore } from "./mock-quote-store";
import { MOCK_PROJECT_XANH } from "./mock-quote-project";
import { MOCK_WAREHOUSE_ID } from "./mock-routes-goods-receipts-store";
import { resetStandardPriceMockStore } from "./mock-standard-price-store";

import type { Quote, QuoteFormOutput } from "@/features/quote/types";

const originalAdapter = api.defaults.adapter;
/** The mock's Sales Manager (`mock-user-grants`: BE seed grants, `sales-quote-price-approvals:APPROVE`). */
const MANAGER = "USER-SM-01";

async function errorOf(promise: Promise<unknown>): Promise<ApiError> {
  try {
    await promise;
  } catch (error: unknown) {
    if (error instanceof ApiError) return error;
    throw error;
  }
  throw new Error("Expected request to fail");
}

function signInAs(userId: string, fullName: string) {
  useAuthStore.setState({
    user: {
      userId,
      fullName,
      email: "t@example.com",
      roles: [],
      username: fullName,
      status: "ACTIVE",
      lastLoginAt: null,
      mustChangePassword: false,
    },
    isAuthenticated: true,
    status: "authenticated",
    impersonatedRole: null,
  });
}

function form(tiers: { minQuantity: string; unitPrice: string }[]) {
  const raw: QuoteFormOutput = {
    customerId: WF02_DEMO_CUSTOMER_ID,
    projectId: MOCK_PROJECT_XANH,
    projectOptional: false,
    validUntil: addDays(vnDay(), 10),
    requestedDeliveryDate: addDays(vnDay(), 21),
    terms: "",
    lines: [
      {
        sku: XANH_SKU,
        cartons: "60",
        cartonPrice: "",
        tiers,
        batchCartons: [],
        // HOP-DONG-API shipping-fee §1.7–§1.8: what a send needs (no fee line: the price checks are unchanged, VC-6).
        shippingSurchargePerCarton: "0",
      },
    ],
    plateFees: [{ sku: XANH_SKU, amount: "1500000" }],
    plannedDeliveryBatches: "1",
    deliveryAddressId: customerAddresses(WF02_DEMO_CUSTOMER_ID)[0]?.addressId ?? "",
    originWarehouseId: MOCK_WAREHOUSE_ID,
  };
  // Raw values: a line sent without a carton price starts from its band's suggested price (ADR-0021).
  return raw;
}

/** Nháp đã đủ giá + phí khuôn, có ước tính ngân sách khớp báo giá, sẵn sàng gửi. */
async function draft(tiers: { minQuantity: string; unitPrice: string }[]): Promise<Quote> {
  const created = await createQuote({ requestId: crypto.randomUUID(), values: form([]) });
  const priced = await updateQuote({
    id: created.id,
    version: created.version,
    values: form(tiers),
  });
  return estimated(priced.id);
}

/** §1.8: the budget estimate a send matches, stored on the quote. */
async function estimated(quoteId: string): Promise<Quote> {
  const values = form([]);
  await estimateShippingBudget({
    quoteId,
    originWarehouseId: values.originWarehouseId,
    deliveryAddressId: values.deliveryAddressId,
    plannedDeliveryBatches: 1,
    lines: [{ sku: XANH_SKU, cartons: 60, batchCartons: [60] }],
  });
  return getQuote(quoteId);
}

/** Bậc 20 thùng 1.000 đ — dưới giá sàn 1.058 đ (giá vốn 961 đ + 10%, `mock-cost-store`). */
const LOW = [{ minQuantity: "20", unitPrice: "1000" }];

beforeAll(async () => {
  // Mock server có lỗi ngẫu nhiên 5% — ghim như mock-routes-quotes.test.ts
  vi.spyOn(Math, "random").mockReturnValue(0.05);
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-11-19T03:00:00Z"));
  activateMockAdapter();
  // Loading every mock route takes seconds when the quote suites run in parallel: pay it here, not in the first test.
  await api.get("/quotes", { params: { page: 0, size: 1 } });
}, 30_000);
beforeEach(() => {
  resetQuoteMockStore();
  resetWf02OrderMockStore();
  resetMockCosts();
  resetStandardPriceMockStore();
  signInAs(WF02_USERS.sales, "Sale demo");
});
afterAll(() => {
  api.defaults.adapter = originalAdapter;
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("kiểm tra giá của nháp theo khung giá (ADR-0021)", () => {
  it("bậc dưới giá sàn → cần duyệt; bậc trong khung không cần", async () => {
    const quote = await draft([...LOW, { minQuantity: "50", unitPrice: "1200" }]);
    expect(quote.priceReviewPending).toBe(false);
    expect(quote.priceCheck).toMatchObject({ needsApproval: true, ready: true });
    expect(quote.priceCheck?.lines[0]?.tiers).toEqual([
      expect.objectContaining({
        minQuantity: 20,
        floorUnitPrice: 1058,
        suggestedUnitPrice: 1250,
        verdict: "BELOW_FLOOR",
        needsApproval: true,
      }),
      expect.objectContaining({
        minQuantity: 50,
        verdict: "AT_OR_ABOVE_SUGGESTED",
        needsApproval: false,
      }),
    ]);
  });

  it("bậc giá bỏ trống lấy giá đề xuất ở số thùng của dòng → gửi thẳng khách", async () => {
    const created = await createQuote({ requestId: crypto.randomUUID(), values: form([]) });
    expect(created.lines[0]?.tiers).toEqual([{ minQuantity: 60, unitPrice: 1150 }]);
    const priced = await updateQuote({
      id: created.id,
      version: created.version,
      values: form([]),
    });
    expect(priced.priceCheck?.needsApproval).toBe(false);
    expect(priced.priceCheck?.lines[0]?.tiers[0]).toMatchObject({
      verdict: "AT_OR_ABOVE_SUGGESTED",
    });
    await estimated(priced.id);
    const sent = await sendQuote({ id: priced.id, version: priced.version });
    expect([sent.status, sent.priceReviewPending]).toEqual(["SENT", false]);
  });

  it("giá vốn hết hạn → nháp vẫn lưu, chưa gửi được (409 QUOTE_PRICING_NOT_READY)", async () => {
    saveMockCostSheet({
      id: crypto.randomUUID(),
      sku: XANH_SKU,
      breaks: [{ minCartons: 20, unitCost: 961 }],
      validUntil: "2026-11-01",
    });
    const quote = await draft([{ minQuantity: "20", unitPrice: "1500" }]);
    expect(quote.priceCheck).toMatchObject({ ready: false });
    expect(quote.priceCheck?.lines[0]?.tiers[0]).toMatchObject({
      floorUnitPrice: null,
      verdict: "COST_EXPIRED",
    });
    const refused = await errorOf(sendQuote({ id: quote.id, version: quote.version }));
    expect([refused.status, refused.code]).toEqual([409, "QUOTE_PRICING_NOT_READY"]);
  });
});

describe("gửi duyệt → duyệt / từ chối / rút lại", () => {
  it("gửi ở lại nháp chờ duyệt, khoá sửa; hàng chờ lọc được; người gửi không tự duyệt; người khác duyệt → gửi khách", async () => {
    const quote = await draft(LOW);
    const waiting = await sendQuote({ id: quote.id, version: quote.version });
    expect([waiting.status, waiting.priceReviewPending]).toEqual(["DRAFT", true]);
    expect(waiting.priceReview).toMatchObject({
      outcome: "PENDING",
      submittedBy: WF02_USERS.sales,
      submittedByName: "Sale demo",
    });
    const queue = await listQuotes({ page: 0, priceReview: "PENDING" });
    // The seed already holds one draft waiting for a price review (vòng kiểm 3, QT-20261203-9004)
    expect(queue.items.map((row) => [row.id, row.priceReviewPending])).toEqual(
      expect.arrayContaining([[quote.id, true]]),
    );
    expect(queue.items.every((row) => row.priceReviewPending)).toBe(true);

    const edit = await errorOf(
      updateQuote({ id: waiting.id, version: waiting.version, values: form(LOW) }),
    );
    expect([edit.status, edit.code]).toEqual([409, "QUOTE_PRICE_REVIEW_PENDING"]);
    // Sales hold no `sales-quote-price-approvals:APPROVE`: refused before any rule (BE `@RequiresPermission`)
    const sales = await errorOf(approveQuotePrice({ id: waiting.id, version: waiting.version }));
    expect([sales.status, sales.code]).toEqual([403, "FORBIDDEN"]);

    signInAs(MANAGER, "Quản lý KD");
    const approved = await approveQuotePrice({
      id: waiting.id,
      version: waiting.version,
      note: "Khách lấy số lượng lớn",
      noteToSales: true,
    });
    expect([approved.status, approved.priceReviewPending]).toEqual(["SENT", false]);
    expect(approved.priceReview).toMatchObject({
      outcome: "APPROVED",
      decidedBy: MANAGER,
      decidedByName: "Quản lý KD",
      note: "Khách lấy số lượng lớn",
    });
    expect(approved.priceCheck).toBeNull();
    // Only the seeded QT-20261203-9004 still waits
    expect(
      (await listQuotes({ page: 0, priceReview: "PENDING" })).items.map((row) => row.quoteNumber),
    ).toEqual(["QT-20261203-9004"]);
  });

  it("từ chối cần lý do; bị từ chối thì về nháp sửa được", async () => {
    const quote = await draft(LOW);
    const waiting = await sendQuote({ id: quote.id, version: quote.version });
    signInAs(MANAGER, "Quản lý KD");
    const blank = await errorOf(
      rejectQuotePrice({ id: waiting.id, version: waiting.version, reason: " " }),
    );
    expect([blank.status, blank.code]).toEqual([400, "VALIDATION_FAILED"]);
    const rejected = await rejectQuotePrice({
      id: waiting.id,
      version: waiting.version,
      reason: "Giá thấp quá",
    });
    expect([rejected.status, rejected.priceReviewPending]).toEqual(["DRAFT", false]);
    expect(rejected.priceReview).toMatchObject({ outcome: "REJECTED", note: "Giá thấp quá" });
    const edited = await updateQuote({
      id: rejected.id,
      version: rejected.version,
      values: form([{ minQuantity: "20", unitPrice: "1250" }]),
    });
    expect(edited.priceCheck?.needsApproval).toBe(false);
  });

  it("Sales rút lại; huỷ lúc đang chờ rút lần gửi duyệt với lý do huỷ; không chờ thì 409 NOT_PENDING", async () => {
    const quote = await draft(LOW);
    const waiting = await sendQuote({ id: quote.id, version: quote.version });
    const withdrawn = await withdrawQuotePriceReview({ id: waiting.id, version: waiting.version });
    expect([withdrawn.priceReviewPending, withdrawn.priceReview?.outcome]).toEqual([
      false,
      "WITHDRAWN",
    ]);
    const again = await errorOf(
      withdrawQuotePriceReview({ id: withdrawn.id, version: withdrawn.version }),
    );
    expect([again.status, again.code]).toEqual([409, "QUOTE_PRICE_REVIEW_NOT_PENDING"]);

    const resent = await sendQuote({ id: withdrawn.id, version: withdrawn.version });
    const cancelled = await cancelQuote({
      id: resent.id,
      version: resent.version,
      reason: "Khách thôi",
    });
    expect(cancelled.status).toBe("CANCELLED");
    expect(cancelled.priceReview).toMatchObject({ outcome: "WITHDRAWN", note: "Khách thôi" });
    expect((await getQuote(cancelled.id)).priceReviewPending).toBe(false);
  });
});

describe("biên của Quản lý kinh doanh (B2.3, D1) và duyệt dưới giá vốn (BR-Q15)", () => {
  it("Sales không đọc được biên (403); Quản lý KD đọc số liệu hiện hành của lượt đang chờ", async () => {
    const quote = await draft(LOW);
    const waiting = await sendQuote({ id: quote.id, version: quote.version });
    const sales = await errorOf(getPriceReviewMargins(waiting.id));
    expect([sales.status, sales.code]).toEqual([403, "FORBIDDEN"]);
    signInAs(MANAGER, "Quản lý KD");
    const margins = await getPriceReviewMargins(waiting.id);
    expect(margins).toMatchObject({
      outcome: "PENDING",
      figuresAt: "NOW",
      ready: true,
      belowCost: false,
      plateFees: [],
    });
    expect(margins.lines).toEqual([
      expect.objectContaining({
        lineNo: 1,
        minCartons: 20,
        price: 1000,
        unitCost: 961,
        floorPrice: 1058,
        suggestedPrice: 1250,
        minMarkupPercent: 10,
        targetMarkupPercent: 30,
        layer: "DEFAULT",
        marginAmount: 39,
        marginOnPrice: 3.9,
        zone: "BELOW_FLOOR",
        submittedUnitCost: 961,
        submittedZone: "BELOW_FLOOR",
      }),
    ]);
  });

  it("giá vốn tăng sau khi gửi → bậc dưới giá vốn: duyệt không ghi chú 400, có ghi chú thì duyệt; Sales không đọc ghi chú khi không chọn", async () => {
    const quote = await draft(LOW);
    const waiting = await sendQuote({ id: quote.id, version: quote.version });
    saveMockCostSheet({
      id: crypto.randomUUID(),
      sku: XANH_SKU,
      breaks: [{ minCartons: 20, unitCost: 1010 }],
      validUntil: "2099-12-31",
    });
    signInAs(MANAGER, "Quản lý KD");
    const margins = await getPriceReviewMargins(waiting.id);
    expect([margins.belowCost, margins.lines[0]?.zone, margins.lines[0]?.marginAmount]).toEqual([
      true,
      "BELOW_COST",
      -10,
    ]);
    expect(margins.lines[0]).toMatchObject({ marginOnPrice: -1, submittedZone: "BELOW_FLOOR" });
    const blank = await errorOf(
      approveQuotePrice({ id: waiting.id, version: waiting.version, note: "  " }),
    );
    expect([blank.status, blank.code, blank.fieldErrors?.note]).toEqual([
      400,
      "QUOTE_BELOW_COST_REASON_REQUIRED",
      "Say why a price below cost is approved",
    ]);
    const approved = await approveQuotePrice({
      id: waiting.id,
      version: waiting.version,
      note: "Giữ khách chiến lược",
    });
    expect(approved.priceReview).toMatchObject({ outcome: "APPROVED", note: null });
    expect((await getPriceReviewMargins(waiting.id)).figuresAt).toBe("APPROVAL");
  });

  it("người gửi duyệt có quyền duyệt vẫn không tự duyệt (403 QUOTE_PRICE_REVIEW_SELF)", async () => {
    const quote = await draft(LOW);
    signInAs(MANAGER, "Quản lý KD");
    const waiting = await sendQuote({ id: quote.id, version: quote.version });
    const self = await errorOf(approveQuotePrice({ id: waiting.id, version: waiting.version }));
    expect([self.status, self.code]).toEqual([403, "QUOTE_PRICE_REVIEW_SELF"]);
  });

  it("phiên bản cũ → 409 OPTIMISTIC_LOCK", async () => {
    const quote = await draft(LOW);
    const waiting = await sendQuote({ id: quote.id, version: quote.version });
    signInAs(MANAGER, "Quản lý KD");
    const stale = await errorOf(
      approveQuotePrice({ id: waiting.id, version: waiting.version - 1 }),
    );
    expect([stale.status, stale.code]).toEqual([409, "OPTIMISTIC_LOCK"]);
  });
});

describe("Q7 (chủ dự án 04/12): yêu cầu gộp của khách đang chờ chặn duyệt giá", () => {
  it("báo giá chờ duyệt có yêu cầu gộp → pendingMergeAskCount 1 (chi tiết + dòng), Quản lý KD duyệt → 409 QUOTE_MERGE_ASK_PENDING; từ chối vẫn được", async () => {
    const quote = await draft(LOW);
    const waiting = await sendQuote({ id: quote.id, version: quote.version });
    addMockMergeAsk({
      requestId: crypto.randomUUID(),
      quoteId: waiting.id,
      requestedAt: "2026-11-19T02:00:00Z",
      lines: [{ designId: "d1", designName: "Mặt chính", customerSku: XANH_SKU, cartons: 20 }],
    });
    expect((await getQuote(waiting.id)).pendingMergeAskCount).toBe(1);
    const queue = await listQuotes({ page: 0, priceReview: "PENDING" });
    expect(queue.items.find((row) => row.id === waiting.id)?.pendingMergeAskCount).toBe(1);
    signInAs(MANAGER, "Quản lý KD");
    const refused = await errorOf(approveQuotePrice({ id: waiting.id, version: waiting.version }));
    expect([refused.status, refused.code, refused.details?.pendingMergeAsks]).toEqual([
      409,
      "QUOTE_MERGE_ASK_PENDING",
      1,
    ]);
    const rejected = await rejectQuotePrice({
      id: waiting.id,
      version: waiting.version,
      reason: "Trả lời yêu cầu gộp trước",
    });
    expect([rejected.status, rejected.priceReviewPending]).toEqual(["DRAFT", false]);
  });
});

describe("giá chuẩn (13 BR-04)", () => {
  it("seed + tạo / sửa / xoá; SKU riêng của khách và SKU lạ bị từ chối", async () => {
    const [seed] = await listStandardPrices();
    expect(seed).toMatchObject({
      sku: "LY-GIAY-DEMO-12OZ",
      productName: "Ly giấy 2 lớp in logo (demo)",
      moq: 10,
    });
    expect(seed?.tiers.map((t) => t.unitPrice)).toEqual(["1300", "1250", "1150", "1050"]);

    const owned = await errorOf(
      createStandardPrice({
        sku: XANH_SKU,
        values: { tiers: [{ minQuantity: 1, unitPrice: "1000" }], note: null },
      }),
    );
    expect([owned.status, owned.code]).toEqual([409, "STANDARD_PRICE_VARIANT_REQUIRED"]);
    const unknown = await errorOf(
      createStandardPrice({
        sku: "KHONG-CO-SKU",
        values: { tiers: [{ minQuantity: 1, unitPrice: "1000" }], note: null },
      }),
    );
    expect([unknown.status, unknown.code]).toEqual([404, "VARIANT_NOT_FOUND"]);
    const duplicate = await errorOf(
      createStandardPrice({
        sku: "LY-GIAY-DEMO-12OZ",
        values: { tiers: [{ minQuantity: 1, unitPrice: "1000" }], note: null },
      }),
    );
    expect([duplicate.status, duplicate.code]).toEqual([409, "CONFLICT"]);

    const updated = await updateStandardPrice({
      sku: "LY-GIAY-DEMO-12OZ",
      version: seed?.version ?? 0,
      values: { tiers: [{ minQuantity: 5, unitPrice: "1400" }], note: "Mới" },
    });
    expect([updated.version, updated.moq, updated.note]).toEqual([1, 5, "Mới"]);
    const stale = await errorOf(
      updateStandardPrice({
        sku: "LY-GIAY-DEMO-12OZ",
        version: 0,
        values: { tiers: [{ minQuantity: 5, unitPrice: "1400" }], note: null },
      }),
    );
    expect([stale.status, stale.code]).toEqual([409, "OPTIMISTIC_LOCK"]);
    await deleteStandardPrice({ sku: "LY-GIAY-DEMO-12OZ", version: 1 });
    expect(await listStandardPrices()).toEqual([]);
  });
});

describe("seed: báo giá chờ duyệt giá (vòng kiểm 3)", () => {
  it("QT-20261203-9004 waits for a price review a salesperson sent, so the Sales Manager's queue is not empty", async () => {
    const queue = await listQuotes({ page: 0, priceReview: "PENDING" });
    const seeded = queue.items.find((row) => row.quoteNumber === "QT-20261203-9004");
    expect(seeded?.priceReviewPending).toBe(true);
    signInAs(MANAGER, "Quản lý KD");
    const margins = await getPriceReviewMargins(seeded?.id ?? "");
    expect(margins.belowCost).toBe(true);
    expect(margins.lines.map((line) => [line.minCartons, line.zone, line.marginAmount])).toEqual([
      [100, "BELOW_FLOOR", 54],
      [200, "BELOW_COST", -6],
    ]);
  });
});
