/**
 * Mock báo giá theo thùng (WF-02 pha A) — chạy qua axios thật + lớp api của `features/quote` / `features/order`, nên kiểm
 * luôn hình response parse được bằng zod của màn hình. Số liệu DS-02a của plan WF02-FE §3 (VAT 8% của NĐ 174/2025 tới hết
 * 2026 — ngày được ghim ở 19/11/2026): 60 thùng × 1.000 × 1.150 + phí khuôn 1.500.000 + VAT = 76.140.000 đ.
 */

import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import {
  cancelQuote,
  convertQuote,
  getQuote,
  getQuotePdf,
  getQuoteStatusCounts,
  listCustomerSkus,
  listQuotes,
  reviseQuote,
  sendQuote,
  updateQuote,
} from "@/features/quote/api";
import { rebaseQuote } from "@/features/quote/quote-deal-api";
import { getOrder } from "@/features/order/api";
import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";

import { resetWf02OrderMockStore } from "./mock-contract-orders";
import { resetContractMockStore } from "./mock-contract-store";
import { resetMockCosts } from "./mock-cost-store";
import { activateMockAdapter } from "./mock-adapter";
import { resetPaymentMockStore } from "./mock-payment-store";
import { WF02_DEMO_CUSTOMER_ID, WF02_TSM_CUSTOMER_ID, XANH_SKU } from "./mock-quote-seed";
import { mockQuotes, resetQuoteMockStore } from "./mock-quote-store";
import { drawMockDraft, editValues } from "./mock-quote-test-drafts";

import type { Quote } from "@/features/quote/types";

const originalAdapter = api.defaults.adapter;
const QT_9001 = "1600be93-80dd-a049-8727-200af2bff2b2";
const SO_900001 = "18a05a36-cbcf-93d9-afb5-7b69d242383d";

async function errorOf(promise: Promise<unknown>): Promise<ApiError> {
  try {
    await promise;
  } catch (error: unknown) {
    if (error instanceof ApiError) return error;
    throw error;
  }
  throw new Error("Expected request to fail");
}

/** Báo giá DS-02a đã gửi: rút từ yêu cầu giá (giá đề xuất, ADR-0021) → nhập phí khuôn 1.500.000 → gửi. */
async function sentQuote(): Promise<Quote> {
  const draft = await drawMockDraft();
  const priced = await updateQuote({
    id: draft.id,
    version: draft.version,
    values: editValues(draft, { plateFees: [{ sku: XANH_SKU, amount: "1500000" }] }),
  });
  return sendQuote({ id: priced.id, version: priced.version });
}

/** Khách chấp nhận (route của storefront — cách đưa báo giá sang ACCEPTED khi chạy mock). */
async function accept(quote: Quote, lines?: { lineId: string; cartons: number }[]) {
  const { data } = await api.post<unknown>(`/quotes/${quote.id}/acceptance`, {
    version: quote.version,
    ...(lines ? { lines } : {}),
  });
  return data;
}

beforeAll(async () => {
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
  resetContractMockStore();
  resetMockCosts();
  resetPaymentMockStore();
});
afterAll(() => {
  api.defaults.adapter = originalAdapter;
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("seed BE (V20261124000600, V20261203000100)", () => {
  it("danh sách: hai báo giá đã chuyển đơn và một nháp lập từ yêu cầu báo giá, lọc theo khách / trạng thái / số báo giá", async () => {
    const all = await listQuotes({ page: 0, size: 20 });
    expect(all.items.map((q) => q.quoteNumber).sort()).toEqual([
      "QT-20261120-9001",
      "QT-20261202-9002",
      "QT-20261203-9003",
      // Vòng kiểm 3: a draft waiting for the Sales Manager's price review
      "QT-20261203-9004",
    ]);
    expect(
      all.items
        .filter((q) => q.status !== "DRAFT")
        .every((q) => q.status === "CONVERTED" && q.convertedOrderId),
    ).toBe(true);
    const tsm = await listQuotes({ page: 0, size: 20, customerId: WF02_TSM_CUSTOMER_ID });
    expect(tsm.items.map((q) => q.quoteNumber).sort()).toEqual([
      "QT-20261202-9002",
      "QT-20261203-9003",
      "QT-20261203-9004",
    ]);
    expect((await listQuotes({ page: 0, status: ["DRAFT"] })).items).toHaveLength(2);
    expect((await listQuotes({ page: 0, search: "9001" })).items).toHaveLength(1);
  });

  it("QT-20261120-9001: VAT 10% ghi cứng của seed → 77.550.000; đơn đã tạo đang chờ ký hợp đồng", async () => {
    const quote = await getQuote(QT_9001);
    expect(quote.proposed).toEqual({
      subtotal: 69_000_000,
      fees: 1_500_000,
      tax: 7_050_000,
      total: 77_550_000,
    });
    expect(quote.accepted?.total).toBe(77_550_000);
    expect(quote.lines[0]).toMatchObject({ moq: 20, proposedUnitPrice: 1150, units: 60_000 });
    expect(quote.convertedOrder).toMatchObject({
      orderId: SO_900001,
      orderNumber: "SO-20261120-900001",
      status: "PENDING_CONTRACT",
      total: 77_550_000,
    });
    expect(quote.history.map((h) => h.toStatus)).toEqual([
      "DRAFT",
      "SENT",
      "ACCEPTED",
      "CONVERTED",
    ]);
  });

  it("GET /quotes/status-counts (đăng ký trước /quotes/:id): số theo trạng thái, tổng, nháp chờ duyệt giá", async () => {
    expect(await getQuoteStatusCounts({})).toEqual({
      byStatus: { CONVERTED: 2, DRAFT: 2 },
      total: 4,
      priceReviewPending: 1,
    });
    expect((await getQuoteStatusCounts({ customerId: WF02_TSM_CUSTOMER_ID }))?.total).toBe(3);
  });

  it("dòng danh sách (R5-2): total, lineCount, firstItemName, convertedOrderStatus như BE QuoteRowResponse", async () => {
    const row = (await listQuotes({ page: 0, search: "9001" })).items[0];
    expect(row).toMatchObject({
      total: 77_550_000,
      lineCount: 1,
      firstItemName: expect.any(String),
    });
    const raw = await api.get<{ items: Record<string, unknown>[] }>("/quotes", {
      params: { page: 0, size: 1, search: "9001" },
    });
    expect(raw.data.items[0]?.convertedOrderStatus).toBe("PENDING_CONTRACT");
  });

  it("form: SKU riêng của khách demo; khách khác không thấy SKU của khách demo", async () => {
    const skus = await listCustomerSkus(WF02_DEMO_CUSTOMER_ID);
    expect(skus.map((s) => s.sku)).toEqual([XANH_SKU]);
    expect(await listCustomerSkus(WF02_TSM_CUSTOMER_ID)).toEqual([
      expect.objectContaining({ sku: "LY-GIAY-DEMO-12OZ-TSM", status: "ACTIVE" }),
    ]);
  });
});

describe("rút từ yêu cầu giá, PUT /quotes/{id} (HOP-DONG-API 2026-12-18 §6.2)", () => {
  it("nháp rút ra có giá đề xuất ở số thùng của dòng; SKU sản xuất lần đầu có dòng phí khuôn chưa có tiền → chưa có tổng", async () => {
    const quote = await drawMockDraft();
    expect([quote.status, quote.quoteNumber, quote.version]).toEqual([
      "DRAFT",
      "QT-20261119-0001",
      0,
    ]);
    // mock-cost-store: XANH 884 đ từ 50 thùng → giá đề xuất 1.150 đ (+30%)
    expect(quote.lines[0]).toMatchObject({ cartonPrice: 1_150_000, taxRate: 8 });
    expect(quote.pricingRequest).toMatchObject({ status: "COSTED", revisionNo: 1 });
    expect(quote.fees).toEqual([
      expect.objectContaining({ kind: "PLATE_FEE", sku: XANH_SKU, amount: null, taxRate: 8 }),
    ]);
    expect(quote.proposed?.total).toBeNull();
  });

  it("giá một thùng theo lineId, dòng giữ id; không chia hết → 400 kèm hai giá gần nhất; lineId lạ → 400", async () => {
    const draft = await drawMockDraft();
    const line = (cartonPrice: string) => [{ ...editValues(draft).lines[0]!, cartonPrice }];
    const quote = await updateQuote({
      id: draft.id,
      version: draft.version,
      values: editValues(draft, { lines: line("1200000") }),
    });
    expect(quote.lines[0]).toEqual(
      expect.objectContaining({
        id: draft.lines[0]?.id,
        cartonPrice: 1_200_000,
        cartons: 60,
        proposedLineTotal: 72_000_000,
      }),
    );
    const refused = await errorOf(
      updateQuote({
        id: quote.id,
        version: quote.version,
        values: editValues(quote, { lines: line("1234567") }),
      }),
    );
    expect([refused.status, refused.code]).toEqual([400, "QUOTE_CARTON_PRICE_NOT_DIVISIBLE"]);
    expect(refused.details).toEqual({
      lines: [expect.objectContaining({ index: 0, lower: 1_234_000, higher: 1_235_000 })],
    });
    const stranger = await errorOf(
      updateQuote({
        id: quote.id,
        version: quote.version,
        values: editValues(quote, {
          lines: [{ ...editValues(quote).lines[0]!, lineId: crypto.randomUUID() }],
        }),
      }),
    );
    expect([stranger.status, stranger.code]).toEqual([400, "QUOTE_LINE_FROM_PRICING_REQUEST"]);
  });

  it("§6.3: nháp nhận bản yêu cầu giá mới đã có giá vốn; bản chưa có giá vốn / không phải bản mới → 409", async () => {
    const draft = await drawMockDraft();
    const stored = mockQuotes().find((q) => q.id === draft.id)!;
    const next = { id: crypto.randomUUID(), revisionNo: 2, status: "PENDING_COSTING" };
    stored.pricingRequest = {
      ...stored.pricingRequest!,
      status: "SUPERSEDED",
      pendingRevision: next,
    };
    const superseded = await errorOf(sendQuote({ id: draft.id, version: draft.version }));
    expect(superseded.code).toBe("QUOTE_PRICING_REQUEST_SUPERSEDED");
    const waiting = await errorOf(
      rebaseQuote({ id: draft.id, version: draft.version, pricingRequestId: next.id }),
    );
    expect(waiting.code).toBe("PRICING_REQUEST_NOT_COSTED");
    const other = await errorOf(
      rebaseQuote({ id: draft.id, version: draft.version, pricingRequestId: crypto.randomUUID() }),
    );
    expect(other.code).toBe("QUOTE_PRICING_REQUEST_NOT_A_REVISION");
    next.status = "COSTED";
    const rebased = await rebaseQuote({
      id: draft.id,
      version: draft.version,
      pricingRequestId: next.id,
    });
    expect(rebased.pricingRequest).toMatchObject({ id: next.id, revisionNo: 2, status: "COSTED" });
    expect(rebased.version).toBe(draft.version + 1);
  });
});

describe("gửi, sửa, version", () => {
  it("phí khuôn chưa có tiền → QUOTE_NOT_PRICED; thiếu hẳn dòng phí khuôn → QUOTE_PLATE_FEE_MISSING", async () => {
    const draft = await drawMockDraft();
    const unpriced = await errorOf(sendQuote({ id: draft.id, version: draft.version }));
    expect([unpriced.status, unpriced.code]).toEqual([409, "QUOTE_NOT_PRICED"]);
    const stored = mockQuotes().find((q) => q.id === draft.id);
    if (stored) stored.fees = [];
    const missing = await errorOf(sendQuote({ id: draft.id, version: draft.version }));
    expect(missing.code).toBe("QUOTE_PLATE_FEE_MISSING");
  });

  it("DS-02a: phí khuôn 1.500.000 → 69.000.000 + 1.500.000 + VAT 5.640.000 = 76.140.000; gửi được", async () => {
    const sent = await sentQuote();
    expect(sent.status).toBe("SENT");
    expect(sent.version).toBe(2);
    expect(sent.proposed).toEqual({
      subtotal: 69_000_000,
      fees: 1_500_000,
      tax: 5_640_000,
      total: 76_140_000,
    });
  });

  it("sửa / gửi bằng version cũ → OPTIMISTIC_LOCK; báo giá đã gửi không sửa được", async () => {
    const sent = await sentQuote();
    const stale = await errorOf(sendQuote({ id: sent.id, version: 0 }));
    expect([stale.status, stale.code]).toEqual([409, "OPTIMISTIC_LOCK"]);
    const edit = await errorOf(
      updateQuote({ id: sent.id, version: sent.version, values: editValues(sent) }),
    );
    expect(edit.code).toBe("INVALID_QUOTE_TRANSITION");
  });
});

describe("khách trả lời → chuyển đơn", () => {
  it("chấp nhận dưới MOQ bị chặn; 60 thùng → ACCEPTED; huỷ báo giá đã chấp nhận (SKU còn bán) bị từ chối", async () => {
    const sent = await sentQuote();
    const lineId = sent.lines[0]?.id ?? "";
    const below = await errorOf(accept(sent, [{ lineId, cartons: 10 }]));
    expect(below.code).toBe("QUOTE_BELOW_MOQ");
    await accept(sent);
    const accepted = await getQuote(sent.id);
    expect(accepted.status).toBe("ACCEPTED");
    expect(accepted.accepted?.total).toBe(76_140_000);
    const cancel = await errorOf(
      cancelQuote({ id: accepted.id, version: accepted.version, reason: "Khách đổi ý" }),
    );
    expect(cancel.code).toBe("INVALID_QUOTE_TRANSITION");
  });

  it("báo giá cũ đã chấp nhận (QD-16): không tạo đơn được, huỷ được dù khách còn hoạt động và SKU còn bán", async () => {
    const sent = await sentQuote();
    await accept(sent);
    const stored = mockQuotes().find((q) => q.id === sent.id);
    if (!stored) throw new Error("quote not stored");
    stored.legacy = true;
    const accepted = await getQuote(sent.id);
    expect([accepted.status, accepted.legacy]).toEqual(["ACCEPTED", true]);
    const convert = await errorOf(convertQuote({ id: accepted.id, version: accepted.version }));
    expect(convert.code).toBe("QUOTE_LINES_LEGACY");
    const cancelled = await cancelQuote({
      id: accepted.id,
      version: accepted.version,
      reason: "Báo giá cũ, lập lại theo SKU của khách",
    });
    expect([cancelled.status, cancelled.cancellationReason]).toEqual([
      "CANCELLED",
      "Báo giá cũ, lập lại theo SKU của khách",
    ]);
  });

  it("chuyển đơn: đơn NHÁP ở số thùng đã chấp nhận; gọi lại trả cùng đơn; đơn parse được ở màn đơn", async () => {
    const sent = await sentQuote();
    await accept(sent);
    const accepted = await getQuote(sent.id);
    const converted = await convertQuote({ id: accepted.id, version: accepted.version });
    expect(converted.status).toBe("CONVERTED");
    const orderId = converted.convertedOrder?.orderId ?? "";
    expect(converted.convertedOrder).toMatchObject({ status: "DRAFT", total: 76_140_000 });
    const again = await convertQuote({ id: accepted.id, version: accepted.version });
    expect(again.convertedOrder?.orderId).toBe(orderId);
    const order = await getOrder(orderId);
    expect(order.orderNumber).toBe("SO-20261119-000001");
    expect(order.lines[0]).toMatchObject({ sku: XANH_SKU, quantity: 60_000, cartons: 60 });
  });

  it("yêu cầu sửa → mở bản sửa: DRAFT, bản sửa 2, phản hồi của khách xoá khỏi báo giá", async () => {
    const sent = await sentQuote();
    await api.post(`/quotes/${sent.id}/change-request`, {
      version: sent.version,
      feedback: "Giảm giá bậc 50 thùng",
    });
    const asked = await getQuote(sent.id);
    expect([asked.status, asked.customerFeedback]).toEqual([
      "CHANGES_REQUESTED",
      "Giảm giá bậc 50 thùng",
    ]);
    const revised = await reviseQuote({ id: asked.id, version: asked.version });
    expect([revised.status, revised.revision, revised.customerFeedback]).toEqual([
      "DRAFT",
      2,
      null,
    ]);
  });

  it("huỷ nháp cần lý do; PDF là blob", async () => {
    const draft = await drawMockDraft();
    const cancelled = await cancelQuote({ id: draft.id, version: 0, reason: "Lập nhầm" });
    expect([cancelled.status, cancelled.cancellationReason]).toEqual(["CANCELLED", "Lập nhầm"]);
    const pdf = await getQuotePdf(QT_9001);
    expect(pdf).toBeInstanceOf(Blob);
    expect(pdf.type).toBe("application/pdf");
  });
});
