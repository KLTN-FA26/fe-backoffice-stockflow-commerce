/**
 * Mock of merge asks and supplementary quotes (flow audit 2026-12-03 §4, §6), driven through axios and the screens' api
 * layer so the zod schemas parse what the mock returns.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import { useAuthStore } from "@/lib/auth/auth-store";
import { openSupplement } from "@/lib/references/quote-supplements";

import { getOrder } from "@/features/order/api";
import { absorbMergeAsk, declineMergeAsk } from "@/features/quote/amendment-api";
import { convertQuote, createQuote, getQuote, sendQuote, updateQuote } from "@/features/quote/api";
import { estimateShippingBudget } from "@/features/quote/shipping-estimate-api";

import { activateMockAdapter } from "./mock-adapter";
import { resetWf02OrderMockStore } from "./mock-contract-orders";
import { resetContractMockStore } from "./mock-contract-store";
import { resetCustomerPriceMockStore } from "./mock-customer-price-store";
import { customerAddresses } from "./mock-quote-address-book";
import { addMockMergeAsk, findMergeAsk } from "./mock-quote-amendment-store";
import { MOCK_PROJECT_XANH } from "./mock-quote-project";
import { addDays, vnDay, WF02_DEMO_CUSTOMER_ID, XANH_SKU } from "./mock-quote-seed";
import { resetQuoteMockStore } from "./mock-quote-store";
import { MOCK_WAREHOUSE_ID } from "./mock-routes-goods-receipts-store";

import type { Quote, QuoteFormOutput } from "@/features/quote/types";

const originalAdapter = api.defaults.adapter;

async function errorOf(promise: Promise<unknown>): Promise<ApiError> {
  try {
    await promise;
  } catch (error: unknown) {
    if (error instanceof ApiError) return error;
    throw error;
  }
  throw new Error("Expected request to fail");
}

const READY = {
  deliveryAddressId: customerAddresses(WF02_DEMO_CUSTOMER_ID)[0]?.addressId ?? "",
  originWarehouseId: MOCK_WAREHOUSE_ID,
};

type FormLine = QuoteFormOutput["lines"][number];
const line = (over: Partial<FormLine> = {}): FormLine => ({
  sku: XANH_SKU,
  cartons: "60",
  cartonPrice: "",
  tiers: [],
  batchCartons: [],
  shippingSurchargePerCarton: "0",
  ...over,
});

function form(over: Partial<QuoteFormOutput> = {}): QuoteFormOutput {
  return {
    customerId: WF02_DEMO_CUSTOMER_ID,
    projectId: MOCK_PROJECT_XANH,
    projectOptional: false,
    validUntil: addDays(vnDay(), 10),
    requestedDeliveryDate: "",
    terms: "",
    lines: [line()],
    plateFees: [{ sku: XANH_SKU, amount: "1500000" }],
    plannedDeliveryBatches: "1",
    ...READY,
    ...over,
  };
}

const draft = () => createQuote({ requestId: crypto.randomUUID(), values: form() });

async function send(quote: Quote, cartons = 60) {
  await estimateShippingBudget({
    quoteId: quote.id,
    ...READY,
    plannedDeliveryBatches: 1,
    lines: [{ sku: XANH_SKU, cartons, batchCartons: [cartons] }],
  });
  return sendQuote({ id: quote.id, version: quote.version });
}

/** Khách chấp nhận (route của storefront). */
async function accept(quote: Quote) {
  await api.post<unknown>(`/quotes/${quote.id}/acceptance`, { version: quote.version });
  return getQuote(quote.id);
}

/** Báo giá dự án đã thành đơn nháp. */
async function convertedQuote() {
  const accepted = await accept(await send(await draft()));
  return convertQuote({ id: accepted.id, version: accepted.version });
}

const open = (baseQuoteId: string) =>
  openSupplement({ baseQuoteId, requestId: crypto.randomUUID() });

beforeAll(async () => {
  vi.spyOn(Math, "random").mockReturnValue(0.05);
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-11-19T03:00:00Z"));
  activateMockAdapter();
  await api.get("/quotes", { params: { page: 0, size: 1 } });
}, 30_000);
beforeEach(() => {
  resetQuoteMockStore();
  resetWf02OrderMockStore();
  resetContractMockStore();
  resetCustomerPriceMockStore();
});
afterAll(() => {
  api.defaults.adapter = originalAdapter;
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("POST /quotes/{id}/supplements", () => {
  it("báo giá chưa thành đơn → 409 QUOTE_SUPPLEMENT_NOT_ALLOWED (QUOTE_NOT_CONVERTED)", async () => {
    const quote = await draft();
    const error = await errorOf(open(quote.id));
    expect([error.status, error.code, error.details?.reason]).toEqual([
      409,
      "QUOTE_SUPPLEMENT_NOT_ALLOWED",
      "QUOTE_NOT_CONVERTED",
    ]);
  });

  it("mở trên báo giá đã thành đơn: nháp -BS1 giữ mọi dòng đơn; mở lại trả cùng báo giá; tìm được theo số gốc", async () => {
    const base = await convertedQuote();
    const opened = await open(base.id);
    expect(opened.quoteNumber).toBe(`${base.quoteNumber}-BS1`);
    expect((await open(base.id)).id).toBe(opened.id);
    const quote = await getQuote(opened.id);
    expect(quote.status).toBe("DRAFT");
    expect(quote.supplement).toMatchObject({ kind: "SUPPLEMENT", baseQuoteId: base.id });
    expect(quote.supplement?.lines.map((l) => [l.sku, l.role])).toEqual([[XANH_SKU, "KEEP"]]);
    expect((await getOrder(base.convertedOrder?.orderId ?? "")).openSupplement?.quoteId).toBe(
      opened.id,
    );
  });

  it("đơn có báo giá bổ sung đang mở → gửi hợp đồng 409 CONTRACT_SUPPLEMENT_OPEN, kèm số báo giá", async () => {
    const base = await convertedQuote();
    const opened = await open(base.id);
    const orderId = base.convertedOrder?.orderId ?? "";
    const error = await errorOf(api.post(`/orders/${orderId}/contract/sending`, { version: 0 }));
    expect([error.status, error.code, error.details?.quoteNumber]).toEqual([
      409,
      "CONTRACT_SUPPLEMENT_OPEN",
      opened.quoteNumber,
    ]);
  });
});

describe("PUT / gửi / chấp nhận báo giá bổ sung", () => {
  async function opened() {
    const base = await convertedQuote();
    const order = await getOrder(base.convertedOrder?.orderId ?? "");
    const quote = await getQuote((await open(base.id)).id);
    return { base, order, quote, orderLineId: order.lines[0]?.lineId ?? "" };
  }

  it("gửi khi chưa đổi gì → 400 QUOTE_SUPPLEMENT_EMPTY; báo giá bổ sung không chuyển thành đơn", async () => {
    const { quote } = await opened();
    expect((await errorOf(sendQuote({ id: quote.id, version: quote.version }))).code).toBe(
      "QUOTE_SUPPLEMENT_EMPTY",
    );
    expect((await errorOf(convertQuote({ id: quote.id, version: quote.version }))).code).toBe(
      "QUOTE_SUPPLEMENT_NOT_CONVERTIBLE",
    );
  });

  it("dòng sai cách → 400 QUOTE_SUPPLEMENT_LINE_INVALID theo lý do; bỏ hết dòng → 409 EMPTIES_ORDER", async () => {
    const { quote, orderLineId } = await opened();
    const save = (over: Partial<QuoteFormOutput>) =>
      errorOf(updateQuote({ id: quote.id, version: quote.version, values: form(over) }));
    const useChange = await save({ lines: [line({ cartons: "80" })] });
    expect([useChange.code, useChange.details?.reason]).toEqual([
      "QUOTE_SUPPLEMENT_LINE_INVALID",
      "USE_CHANGE",
    ]);
    const both = await save({
      lines: [line({ amendsOrderLineId: orderLineId })],
      removedOrderLineIds: [orderLineId],
    });
    expect(both.details?.reason).toBe("CHANGE_AND_REMOVE");
    // The form never sends an empty offer (zod min 1): the route is driven directly, as an old client could.
    const empties = await errorOf(
      api.put(`/quotes/${quote.id}`, {
        version: quote.version,
        validUntil: quote.validUntil,
        lines: [],
        removedOrderLineIds: [orderLineId],
      }),
    );
    expect(empties.code).toBe("QUOTE_SUPPLEMENT_EMPTIES_ORDER");
  });

  it("đổi số thùng → CHANGE; khách chấp nhận → đơn theo báo giá, báo giá gốc ghi một lần sửa", async () => {
    const { order, quote, orderLineId } = await opened();
    const saved = await updateQuote({
      id: quote.id,
      version: quote.version,
      values: form({ lines: [line({ cartons: "80", amendsOrderLineId: orderLineId })] }),
    });
    expect(saved.supplement?.lines[0]).toMatchObject({ role: "CHANGE", cartonsBefore: 60 });
    const accepted = await accept(await send(saved, 80));
    expect(accepted.status).toBe("CONVERTED");
    const after = await getOrder(order.orderId);
    expect(after.lines.map((l) => [l.lineId, l.cartons])).toEqual([[orderLineId, 80]]);
    const amendments = after.amendments ?? [];
    expect(amendments.map((a) => a.supplementNumber)).toEqual([quote.quoteNumber]);
    expect(after.openSupplement ?? null).toBeNull();
  });
});

describe("GET /orders/{id} — amendment totals are money (BE OrderResponse.withoutMoney)", () => {
  const signIn = (userId: string | null) =>
    useAuthStore.setState({
      user: userId
        ? {
            userId,
            fullName: "T",
            email: "t@t.vn",
            roles: [],
            username: "t",
            status: "ACTIVE",
            lastLoginAt: null,
            mustChangePassword: false,
          }
        : null,
    });
  afterAll(() => signIn(null));

  it("không có payment-installments:READ → không có totalBefore/totalAfter, đơn vẫn mở được", async () => {
    const base = await convertedQuote();
    const order = await getOrder(base.convertedOrder?.orderId ?? "");
    const quote = await getQuote((await open(base.id)).id);
    const saved = await updateQuote({
      id: quote.id,
      version: quote.version,
      values: form({
        lines: [line({ cartons: "80", amendsOrderLineId: order.lines[0]?.lineId ?? "" })],
      }),
    });
    await accept(await send(saved, 80));
    signIn("USER-WH-01");
    const hidden = (await getOrder(order.orderId)).amendments?.[0];
    expect(hidden?.supplementNumber).toBe(quote.quoteNumber);
    expect([hidden?.totalBefore, hidden?.totalAfter]).toEqual([null, null]);
    signIn("USER-SALE-01");
    const shown = (await getOrder(order.orderId)).amendments?.[0];
    expect(typeof shown?.totalBefore).toBe("number");
    expect(typeof shown?.totalAfter).toBe("number");
  });
});

describe("POST /quotes/{id}/merge-asks/{requestId}/absorption|decline", () => {
  const ask = (quoteId: string) =>
    addMockMergeAsk({
      requestId: crypto.randomUUID(),
      quoteId,
      requestedAt: "2026-11-19T02:00:00Z",
      lines: [{ designId: "d1", designName: "Mặt chính", customerSku: XANH_SKU, cartons: 20 }],
    });

  it("gộp vào nháp: cộng số thùng, yêu cầu ABSORBED; sai version → OPTIMISTIC_LOCK; gộp lại → 409 NOT_PENDING", async () => {
    const quote = await draft();
    const { requestId } = ask(quote.id);
    expect((await getQuote(quote.id)).pendingMergeAsks.map((a) => a.requestId)).toEqual([
      requestId,
    ]);
    const stale = await errorOf(
      absorbMergeAsk({ quoteId: quote.id, requestId, version: quote.version + 5 }),
    );
    expect(stale.code).toBe("OPTIMISTIC_LOCK");
    const merged = await absorbMergeAsk({ quoteId: quote.id, requestId, version: quote.version });
    expect(merged.lines[0]?.cartons).toBe(80);
    expect(merged.pendingMergeAsks).toEqual([]);
    expect(findMergeAsk(requestId)).toMatchObject({
      state: "ABSORBED",
      mergedIntoQuoteId: quote.id,
    });
    const declined = await errorOf(declineMergeAsk({ quoteId: quote.id, requestId, reason: "x" }));
    expect(declined.code).toBe("QUOTE_MERGE_ASK_NOT_PENDING");
  });

  it("gộp vào báo giá đã thành đơn → vào báo giá bổ sung của đơn (dòng CHANGE)", async () => {
    const base = await convertedQuote();
    const { requestId } = ask(base.id);
    const merged = await absorbMergeAsk({ quoteId: base.id, requestId, version: base.version });
    expect(merged.quoteNumber).toBe(`${base.quoteNumber}-BS1`);
    expect(merged.supplement?.lines[0]).toMatchObject({ role: "CHANGE", cartonsBefore: 60 });
  });

  it("Q7: yêu cầu gộp chờ trên báo giá gốc → báo giá bổ sung mang pendingMergeAskCount 1 và không gửi được", async () => {
    const base = await convertedQuote();
    const order = await getOrder(base.convertedOrder?.orderId ?? "");
    const opened = await getQuote((await open(base.id)).id);
    const supplement = await updateQuote({
      id: opened.id,
      version: opened.version,
      values: form({
        lines: [line({ cartons: "80", amendsOrderLineId: order.lines[0]?.lineId ?? "" })],
      }),
    });
    expect(supplement.pendingMergeAskCount).toBe(0);
    ask(base.id);
    const blocked = await getQuote(supplement.id);
    expect([blocked.pendingMergeAskCount, blocked.pendingMergeAsks.length]).toEqual([1, 0]);
    expect(blocked.baseQuotePendingMergeAsks[0]).toMatchObject({
      baseQuoteId: base.id,
      baseQuoteNumber: base.quoteNumber,
      baseQuoteVersion: base.version,
    });
    const refused = await errorOf(sendQuote({ id: blocked.id, version: blocked.version }));
    expect([refused.code, refused.details?.pendingMergeAsks]).toEqual([
      "QUOTE_MERGE_ASK_PENDING",
      1,
    ]);
  });

  it("từ chối: lý do trống → 400; có lý do → DECLINED, lý do lưu lại", async () => {
    const quote = await draft();
    const { requestId } = ask(quote.id);
    const blank = await errorOf(declineMergeAsk({ quoteId: quote.id, requestId, reason: " " }));
    expect([blank.status, blank.code]).toEqual([400, "VALIDATION_FAILED"]);
    await declineMergeAsk({ quoteId: quote.id, requestId, reason: "Khách đặt đơn riêng" });
    expect(findMergeAsk(requestId)).toMatchObject({
      state: "DECLINED",
      declineReason: "Khách đặt đơn riêng",
    });
  });

  it("yêu cầu của báo giá khác → 404", async () => {
    const [one, other] = [await draft(), await draft()];
    const { requestId } = ask(one.id);
    const error = await errorOf(
      absorbMergeAsk({ quoteId: other.id, requestId, version: other.version }),
    );
    expect(error.status).toBe(404);
  });
});
