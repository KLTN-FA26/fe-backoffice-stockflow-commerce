/**
 * Mock of the quote's shipping fee (HOP-DONG-API shipping-fee-2026-12-01 §3.3) through the real axios + the quote api
 * layer, so the screens' zod parses the answers: the budget (§1.13 shape — rental-priced batches, a
 * province-only run and a batch too big to price), the address book, and a draft estimated, sent and converted (VC-8).
 */

import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { getOrder } from "@/features/order/api";
import { convertQuote, createQuote, getQuote, sendQuote, updateQuote } from "@/features/quote/api";
import { createQuoteDeliveryAddress } from "@/features/quote/delivery-address-api";
import {
  estimateShippingBudget,
  getQuoteShippingEstimates,
} from "@/features/quote/shipping-estimate-api";
import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";

import { resetWf02OrderMockStore } from "./mock-contract-orders";
import { resetCustomerPriceMockStore } from "./mock-customer-price-store";
import { activateMockAdapter } from "./mock-adapter";
import { customerAddresses, resetMockAddressBook } from "./mock-quote-address-book";
import { pricingMock } from "./mock-pricing-store";
import { resetMockBudgets } from "./mock-quote-budget";
import { WF02_DEMO_CUSTOMER_ID, XANH_SKU, addDays, vnDay } from "./mock-quote-seed";
import { mockQuotes, resetQuoteMockStore } from "./mock-quote-store";
import { MOCK_PROJECT_XANH } from "./mock-quote-project";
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
    projectId: MOCK_PROJECT_XANH,
    projectOptional: false,
    validUntil: addDays(vnDay(), 10),
    requestedDeliveryDate: "",
    terms: "",
    lines: [
      {
        sku: XANH_SKU,
        cartons: "60",
        cartonPrice: "",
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
  // Raw values: the BE still prices a line sent without a carton price from the reference (the form asks for one, F3).
  return raw;
}

/** A draft with its address, warehouse and surcharge, priced (plate fee), not yet estimated. */
async function draft(): Promise<Quote> {
  const created = await createQuote({ requestId: crypto.randomUUID(), values: form() });
  return updateQuote({ id: created.id, version: created.version, values: form() });
}

const estimateOf = (quote: Pick<Quote, "id">, cartons = 60) =>
  estimateShippingBudget({
    quoteId: quote.id,
    originWarehouseId: MOCK_WAREHOUSE_ID,
    deliveryAddressId: ADDRESS(),
    plannedDeliveryBatches: 1,
    lines: [{ sku: XANH_SKU, cartons, batchCartons: [cartons] }],
  });

beforeAll(async () => {
  // The mock server fails 5 % of calls at random; pin it off, as the other mock route tests do.
  vi.spyOn(Math, "random").mockReturnValue(0.05);
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-11-19T03:00:00Z"));
  activateMockAdapter();
  // Loading every mock route takes seconds when the quote suites run in parallel: pay it here, not in the first test.
  await api.get("/quotes", { params: { page: 0, size: 1 } });
}, 30_000);
/** Goong 04/12: the origin warehouse has its departure point → road km (ROAD). */
const setOrigin = (warehouseId: string) =>
  pricingMock.origins.set(warehouseId, {
    warehouseId,
    warehouseCode: "HCM",
    warehouseName: "Kho HCM",
    address: "KCN",
    latitude: 10.75,
    longitude: 106.72,
    geoSource: "GOONG",
    version: 0,
    updatedAt: null,
    updatedByName: null,
  });
beforeEach(() => {
  pricingMock.origins.clear();
  resetQuoteMockStore();
  resetWf02OrderMockStore();
  resetCustomerPriceMockStore();
  resetMockAddressBook();
  resetMockBudgets();
});
afterAll(() => {
  api.defaults.adapter = originalAdapter;
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("POST /quote-shipping-estimates/budget (deterministic, §1.13 shape)", () => {
  it("nội tỉnh: mọi đợt giá thuê (không còn giá hãng); ngân sách + 10%, gợi ý làm tròn lên", async () => {
    const budget = await estimateShippingBudget({
      customerId: WF02_DEMO_CUSTOMER_ID,
      originWarehouseId: MOCK_WAREHOUSE_ID,
      deliveryAddressId: ADDRESS(),
      plannedDeliveryBatches: 2,
      lines: [{ sku: XANH_SKU, cartons: 300, batchCartons: [250, 50] }],
    });
    expect(budget).toMatchObject({ status: "PRICED", routeKind: "UNKNOWN", quoteId: null });
    expect(budget.batches[0]).toMatchObject({
      priceSource: "RENTAL_PRICE",
      chosen: { code: "TRUCK_8T", vehicles: 1 },
      costExclVat: 2_200_000,
    });
    expect(budget.batches[1]).toMatchObject({ priceSource: "RENTAL_PRICE" });
    for (const batch of budget.batches) {
      expect(batch).not.toHaveProperty("carrierPriceMissing");
      expect(batch).not.toHaveProperty("carrierEnvironment");
    }
    expect(budget.estimatedCost).toBe(
      budget.batches.reduce((sum, b) => sum + (b.costExclVat ?? 0), 0),
    );
    expect(budget.budget).toBeCloseTo((budget.estimatedCost ?? 0) * 1.1, 0);
  });

  it("chỉ có tỉnh: theo tỉnh, giá thuê, lý do NO_ADDRESS; một đợt quá 3.000 thùng → NOT_PRICED (200, không lỗi)", async () => {
    const byProvince = await estimateShippingBudget({
      originWarehouseId: MOCK_WAREHOUSE_ID,
      deliveryProvinceCode: "01",
      plannedDeliveryBatches: 1,
      lines: [{ sku: XANH_SKU, cartons: 60 }],
    });
    expect(byProvince).toMatchObject({ routeKind: "PROVINCE_ONLY", status: "PRICED" });
    expect(byProvince.batches[0]).toMatchObject({ priceSource: "RENTAL_PRICE" });
    const tooBig = await estimateShippingBudget({
      originWarehouseId: MOCK_WAREHOUSE_ID,
      deliveryProvinceCode: "79",
      plannedDeliveryBatches: 1,
      lines: [{ sku: XANH_SKU, cartons: 3001 }],
    });
    expect(tooBig).toMatchObject({
      status: "NOT_PRICED",
      notPricedReason: "TOO_MANY_CARTONS",
      budget: null,
    });
    expect(tooBig.lines[0]?.suggestedSurchargePerCarton).toBeNull();
  });

  it("pricing round 2: mốc trong câu trả lời (mốc mở không chọn tay); ngân sách xe ở budgetSurchargePerCarton", async () => {
    const budget = await estimateShippingBudget({
      customerId: WF02_DEMO_CUSTOMER_ID,
      originWarehouseId: MOCK_WAREHOUSE_ID,
      deliveryAddressId: ADDRESS(),
      plannedDeliveryBatches: 1,
      lines: [{ sku: XANH_SKU, cartons: 60 }],
    });
    expect(budget.distanceShippingFee?.bands.map((b) => [b.code, b.choosableByHand])).toEqual([
      ["B1", true],
      ["B2", true],
      ["B3", false],
    ]);
    const line = budget.lines[0];
    expect(typeof line?.budgetSurchargePerCarton).toBe("number");
    // The suggestion is the distance fee's share, never the vehicle budget's.
    expect(line?.suggestedSurchargePerCarton ?? null).toBe(
      budget.distanceShippingFee?.suggestedSurchargePerCarton[XANH_SKU] ?? null,
    );
    if (line?.suggestedSurchargePerCarton == null) expect(budget.suggestedFee ?? null).toBeNull();
  });

  it("Goong 04/12: kho xuất chưa có điểm → NO_ORIGIN, chưa có tổng; chọn mốc tay → BAND_BY_HAND", async () => {
    const run = (distanceBandCode?: string) =>
      estimateShippingBudget({
        customerId: WF02_DEMO_CUSTOMER_ID,
        originWarehouseId: MOCK_WAREHOUSE_ID,
        deliveryAddressId: ADDRESS(),
        plannedDeliveryBatches: 1,
        lines: [{ sku: XANH_SKU, cartons: 60 }],
        ...(distanceBandCode ? { distanceBandCode } : {}),
      });
    expect((await run()).distanceShippingFee).toMatchObject({
      status: "NO_ORIGIN",
      km: null,
      bandCode: null,
      fee: null,
    });
    expect((await run("B2")).distanceShippingFee).toMatchObject({
      status: "BAND_BY_HAND",
      bandCode: "B2",
      bandChosenByHand: true,
    });
  });

  it("pricing round 2: mốc chọn tay bị từ chối khi đã có địa chỉ (BandByHandWithRoad) hoặc là mốc mở (OpenBandByHand)", async () => {
    setOrigin(MOCK_WAREHOUSE_ID);
    const withRoad = await errorOf(
      estimateShippingBudget({
        customerId: WF02_DEMO_CUSTOMER_ID,
        originWarehouseId: MOCK_WAREHOUSE_ID,
        deliveryAddressId: ADDRESS(),
        plannedDeliveryBatches: 1,
        lines: [{ sku: XANH_SKU, cartons: 60 }],
        distanceBandCode: "B1",
      }),
    );
    expect(withRoad).toMatchObject({ status: 400 });
    expect(withRoad.fieldCodes?.distanceBandCode).toBe("BandByHandWithRoad");
    const byProvince = (distanceBandCode: string) =>
      estimateShippingBudget({
        originWarehouseId: MOCK_WAREHOUSE_ID,
        deliveryProvinceCode: "01",
        plannedDeliveryBatches: 1,
        lines: [{ sku: XANH_SKU, cartons: 60 }],
        distanceBandCode,
      });
    // FreightDistancePricing.price refuses on `bandCode`: the open band, and a band the policy no longer has.
    expect((await errorOf(byProvince("B3"))).fieldCodes?.bandCode).toBe("OpenBandByHand");
    expect((await errorOf(byProvince("B9"))).fieldCodes?.bandCode).toBe("Unknown");
    expect((await byProvince("B1")).distanceShippingFee).toMatchObject({
      bandCode: "B1",
      bandChosenByHand: true,
    });
  });

  it("đợt trống → 400 batches[k]; kho lạ → 404", async () => {
    const empty = await errorOf(
      estimateShippingBudget({
        originWarehouseId: MOCK_WAREHOUSE_ID,
        deliveryProvinceCode: "79",
        plannedDeliveryBatches: 2,
        lines: [{ sku: XANH_SKU, cartons: 1, batchCartons: [1, 0] }],
      }),
    );
    expect([empty.status, empty.code]).toEqual([400, "VALIDATION_FAILED"]);
    expect(empty.fieldErrors).toHaveProperty(["batches[1]"]);
    const warehouse = await errorOf(
      estimateShippingBudget({
        originWarehouseId: "00000000-0000-4000-8000-000000000000",
        deliveryProvinceCode: "79",
        plannedDeliveryBatches: 1,
        lines: [{ sku: XANH_SKU, cartons: 1 }],
      }),
    );
    expect(warehouse.code).toBe("WAREHOUSE_NOT_FOUND");
  });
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

describe("Nháp → ước tính → gửi → chấp nhận → tạo đơn (VC-7, VC-8, §1.8)", () => {
  it("chưa ước tính → 409 STALE; ước tính khớp → gửi được, bản chụp lúc gửi có ngân sách và phí; đơn giữ địa chỉ đã chấp nhận", async () => {
    const quote = await draft();
    expect(quote.deliveryAddress?.line1).toBe("12 Nguyễn Huệ");
    expect(quote.originWarehouseName).toBe("Kho Hồ Chí Minh");
    expect(quote.shippingFeeDerived).toBe(true);
    const stale = await errorOf(sendQuote({ id: quote.id, version: quote.version }));
    expect([stale.status, stale.code]).toEqual([409, "QUOTE_SHIPPING_ESTIMATE_STALE"]);
    await estimateOf(quote);
    const ready = await getQuote(quote.id);
    expect(ready.freight).toMatchObject({ matchesOffer: true, fee: 60_000 });
    const sent = await sendQuote({ id: ready.id, version: ready.version });
    expect(sent.status).toBe("SENT");
    const estimates = await getQuoteShippingEstimates(sent.id);
    expect(estimates.sent[0]).toMatchObject({ method: "BUDGET", shippingFee: 60_000 });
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

  it("đổi số thùng sau khi ước tính → không còn khớp → 409 STALE", async () => {
    const quote = await draft();
    await estimateOf(quote);
    const changed = await updateQuote({
      id: quote.id,
      version: quote.version,
      values: form({
        lines: [{ ...form().lines[0], cartons: "80" }],
      }),
    });
    expect(changed.freight?.matchesOffer).toBe(false);
    const stale = await errorOf(sendQuote({ id: changed.id, version: changed.version }));
    expect(stale.code).toBe("QUOTE_SHIPPING_ESTIMATE_STALE");
  });

  it("báo giá cũ không có địa chỉ: tạo đơn phải chọn địa chỉ (422), chọn rồi thì tạo được", async () => {
    const quote = await draft();
    await estimateOf(quote);
    const ready = await getQuote(quote.id);
    const sent = await sendQuote({ id: ready.id, version: ready.version });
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
    await estimateOf(quote);
    const ready = await getQuote(quote.id);
    const sent = await sendQuote({ id: ready.id, version: ready.version });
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
