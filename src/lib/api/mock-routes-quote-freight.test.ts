/**
 * Mock of the quote's shipping fee (HOP-DONG-API shipping-fee-2026-12-01 §3.3; decision 02/12/2026: no budget estimate)
 * through the real axios + the quote api layer, so the screens' zod parses the answers: the address book, and a draft sent
 * and converted (VC-8).
 */

import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { getOrder } from "@/features/order/api";
import { convertQuote, createQuote, getQuote, sendQuote, updateQuote } from "@/features/quote/api";
import { createQuoteDeliveryAddress } from "@/features/quote/delivery-address-api";
import { quoteFormSchema } from "@/features/quote/form-schemas";
import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";

import { resetWf02OrderMockStore } from "./mock-contract-orders";
import { resetCustomerPriceMockStore } from "./mock-customer-price-store";
import { activateMockAdapter } from "./mock-adapter";
import { customerAddresses, resetMockAddressBook } from "./mock-quote-address-book";
import { WF02_DEMO_CUSTOMER_ID, XANH_SKU, addDays, vnDay } from "./mock-quote-seed";
import { mockQuotes, resetQuoteMockStore } from "./mock-quote-store";
import { MOCK_WAREHOUSE_ID } from "./mock-routes-goods-receipts-store";

import type { Quote, QuoteFormOutput } from "@/features/quote/types";

const originalAdapter = api.defaults.adapter;
const ADDRESS = () => customerAddresses(WF02_DEMO_CUSTOMER_ID)[0]?.addressId ?? "";

async function errorOf(promise: Promise<unknown>): Promise<ApiError> {
  try {
    await promise;
  } catch (error: unknown) {
    if (error instanceof ApiError) return error;
    throw error;
  }
  throw new Error("Expected request to fail");
}

function form(over: Partial<QuoteFormOutput> = {}) {
  const raw: QuoteFormOutput = {
    customerId: WF02_DEMO_CUSTOMER_ID,
    validUntil: addDays(vnDay(), 10),
    requestedDeliveryDate: "",
    terms: "",
    lines: [
      {
        sku: XANH_SKU,
        cartons: "60",
        hasCustomerPrice: true,
        tiers: [],
        batchCartons: [],
        shippingSurchargePerCarton: "1000",
      },
    ],
    plateFees: [{ sku: XANH_SKU, amount: "1500000" }],
    plannedDeliveryBatches: "1",
    deliveryAddressId: ADDRESS(),
    originWarehouseId: MOCK_WAREHOUSE_ID,
    ...over,
  };
  return quoteFormSchema.parse(raw);
}

/** A draft with its address, warehouse and surcharge, priced (plate fee). */
async function draft(): Promise<Quote> {
  const created = await createQuote({ requestId: crypto.randomUUID(), values: form() });
  return updateQuote({ id: created.id, version: created.version, values: form() });
}

beforeAll(async () => {
  // The mock server fails 5 % of calls at random; pin it off, as the other mock route tests do.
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
  resetCustomerPriceMockStore();
  resetMockAddressBook();
});
afterAll(() => {
  api.defaults.adapter = originalAdapter;
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("Sổ địa chỉ (VC-7)", () => {
  it("thêm địa chỉ giao → 201, có trong sổ; số điện thoại sai → 400 ở phone", async () => {
    const created = await createQuoteDeliveryAddress({
      customerId: WF02_DEMO_CUSTOMER_ID,
      body: {
        type: "SHIPPING",
        recipientName: "Chị Lan",
        phone: "0912345678",
        line1: "1 Lê Duẩn",
        wardCode: "26734",
        wardName: "Phường Sài Gòn",
        provinceCode: "79",
        provinceName: "Thành phố Hồ Chí Minh",
        countryCode: "VN",
        defaultAddress: false,
      },
    });
    expect(created).toMatchObject({ type: "SHIPPING", defaultAddress: false });
    const { data } = await api.get<{ addressId: string }[]>(
      `/customers/${WF02_DEMO_CUSTOMER_ID}/addresses`,
    );
    expect(data.map((address) => address.addressId)).toContain(created.addressId);
    const bad = await errorOf(
      api.post(`/customers/${WF02_DEMO_CUSTOMER_ID}/addresses`, {
        type: "SHIPPING",
        recipientName: "X",
        phone: "123",
        line1: "1",
        wardCode: "1",
        wardName: "P",
        provinceCode: "79",
        provinceName: "HCM",
        countryCode: "VN",
      }),
    );
    expect(bad.fieldErrors).toHaveProperty(["phone"]);
  });
});

describe("Nháp → gửi → chấp nhận → tạo đơn (VC-7, VC-8)", () => {
  it("gửi được ngay khi có địa chỉ, kho và phụ phí (không cần ước tính); đơn giữ địa chỉ đã chấp nhận", async () => {
    const quote = await draft();
    expect(quote.deliveryAddress?.line1).toBe("12 Nguyễn Huệ");
    expect(quote.originWarehouseName).toBe("Kho Hồ Chí Minh");
    expect(quote.shippingFeeDerived).toBe(true);
    expect(quote).not.toHaveProperty("freight");
    const sent = await sendQuote({ id: quote.id, version: quote.version });
    expect(sent.status).toBe("SENT");
    await api.post(`/quotes/${sent.id}/acceptance`, { version: sent.version });
    const accepted = await getQuote(sent.id);
    const fixed = await errorOf(
      convertQuote({
        id: accepted.id,
        version: accepted.version,
        shippingAddressId: customerAddresses(WF02_DEMO_CUSTOMER_ID)[1]?.addressId,
      }),
    );
    expect(fixed.code).toBe("QUOTE_DELIVERY_ADDRESS_FIXED");
    const converted = await convertQuote({ id: accepted.id, version: accepted.version });
    expect(converted.status).toBe("CONVERTED");
  });

  it("thiếu phụ phí một dòng → 422 QUOTE_SHIPPING_SURCHARGE_MISSING", async () => {
    const created = await createQuote({
      requestId: crypto.randomUUID(),
      values: form({ lines: [{ ...form().lines[0], shippingSurchargePerCarton: "" }] }),
    });
    const saved = await updateQuote({
      id: created.id,
      version: created.version,
      values: form({ lines: [{ ...form().lines[0], shippingSurchargePerCarton: "" }] }),
    });
    const refused = await errorOf(sendQuote({ id: saved.id, version: saved.version }));
    expect([refused.status, refused.code]).toEqual([422, "QUOTE_SHIPPING_SURCHARGE_MISSING"]);
  });

  it("báo giá cũ không có địa chỉ: tạo đơn phải chọn địa chỉ (422), chọn rồi thì tạo được", async () => {
    const quote = await draft();
    const sent = await sendQuote({ id: quote.id, version: quote.version });
    await api.post(`/quotes/${sent.id}/acceptance`, { version: sent.version });
    const stored = mockQuotes().find((q) => q.id === sent.id);
    if (stored) Object.assign(stored, { deliveryAddressId: null, deliveryAddress: null });
    const accepted = await getQuote(sent.id);
    const required = await errorOf(convertQuote({ id: accepted.id, version: accepted.version }));
    expect([required.status, required.code]).toEqual([422, "QUOTE_CONVERSION_ADDRESS_REQUIRED"]);
    const converted = await convertQuote({
      id: accepted.id,
      version: accepted.version,
      shippingAddressId: ADDRESS(),
    });
    expect(converted.status).toBe("CONVERTED");
  });
});

describe("Đơn chuyển từ báo giá giao tới địa chỉ trên báo giá (VC-8, Q7)", () => {
  async function acceptedQuote() {
    const quote = await draft();
    const sent = await sendQuote({ id: quote.id, version: quote.version });
    await api.post(`/quotes/${sent.id}/acceptance`, { version: sent.version });
    return sent.id;
  }

  it("đơn ghi ảnh chụp địa chỉ khách đã chấp nhận trên báo giá, không phải địa chỉ mặc định của khách", async () => {
    const id = await acceptedQuote();
    // Ảnh chụp trên báo giá khác địa chỉ mặc định của seed khách (12 Nguyễn Huệ)
    const stored = mockQuotes().find((q) => q.id === id);
    if (stored?.deliveryAddress)
      Object.assign(stored.deliveryAddress, { line1: "1 Lê Duẩn", line2: "Tầng 3" });
    const accepted = await getQuote(id);
    const converted = await convertQuote({ id, version: accepted.version });
    const order = await getOrder(converted.convertedOrder?.orderId ?? "");
    expect(order.shippingAddressText).toMatch(/^1 Lê Duẩn, Tầng 3/);
  });

  it("báo giá cũ không có địa chỉ: đơn ghi địa chỉ Sale chọn lúc tạo đơn", async () => {
    const id = await acceptedQuote();
    const stored = mockQuotes().find((q) => q.id === id);
    if (stored) Object.assign(stored, { deliveryAddressId: null, deliveryAddress: null });
    const chosen = await createQuoteDeliveryAddress({
      customerId: WF02_DEMO_CUSTOMER_ID,
      body: {
        type: "SHIPPING",
        recipientName: "Chị Lan",
        phone: "0912345678",
        line1: "5 Hai Bà Trưng",
        wardCode: "26734",
        wardName: "Phường Sài Gòn",
        provinceCode: "79",
        provinceName: "Thành phố Hồ Chí Minh",
        countryCode: "VN",
        defaultAddress: false,
      },
    });
    const accepted = await getQuote(id);
    const converted = await convertQuote({
      id,
      version: accepted.version,
      shippingAddressId: chosen.addressId,
    });
    const order = await getOrder(converted.convertedOrder?.orderId ?? "");
    expect(order.shippingAddressText).toMatch(/^5 Hai Bà Trưng/);
    expect(order.recipientName).toBe("Chị Lan");
  });
});
