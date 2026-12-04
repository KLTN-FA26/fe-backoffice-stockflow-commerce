/**
 * Contract test — zod parse đúng hình JSON BE (Jackson non_null: key null bị BỎ HẲN).
 * credit-hold: BE CreditHoldResponse (SCRUM-427). production-order: hợp đồng đã thống nhất
 * (CONTRACT PENDING — field theo cột DB production.production_order).
 */

import { describe, expect, it } from "vitest";

import { contractDraft, contractSent } from "./__fixtures__/contract";
import { apiCreditPosition, apiOrder } from "./__fixtures__/order";
import {
  creditHoldDtoSchema,
  creditHoldPageDtoSchema,
  creditPositionDtoSchema,
} from "./credit-hold-schemas";
import { productionOrderDtoSchema, productionOrderPageDtoSchema } from "./production-schemas";
import { toOrderHistoryEntry } from "./history-api";
import { orderHistoryEntryDtoSchema } from "./history-schemas";
import { contractBatchPlanMismatch } from "./sales-contract-batch-plan";
import { salesContractDtoSchema } from "./sales-contract-schemas";
import { orderDtoSchema } from "./schemas";

const hold = {
  order: { ...apiOrder, status: "ON_HOLD", paymentTerm: "CREDIT" },
  checkedAt: "2026-09-07T03:16:00Z",
  creditLimit: 1_000_000,
  exposure: 800_000,
  orderAmount: 350_000,
};

describe("CreditHoldResponse", () => {
  it("parse đơn lồng + số liệu hạn mức", () => {
    expect(creditHoldDtoSchema.parse(hold).order.paymentTerm).toBe("CREDIT");
  });

  it("thiếu số liệu bắt buộc (creditLimit) → fail — bug contract", () => {
    const { creditLimit: _omit, ...rest } = hold;
    void _omit;
    expect(creditHoldDtoSchema.safeParse(rest).success).toBe(false);
  });

  it("PageResponse trang từ 0", () => {
    const page = creditHoldPageDtoSchema.parse({
      items: [hold],
      page: 0,
      size: 20,
      totalElements: 1,
      totalPages: 1,
      hasNext: false,
      hasPrevious: false,
    });
    expect(page.items).toHaveLength(1);
  });
});

/** Dòng danh sách BE không mang `paymentTerm` ("null on list rows that do not carry it" → key vắng). */
const { paymentTerm: _listRowOmits, ...listRow } = apiOrder;
void _listRowOmits;

describe("OrderResponse — field SCRUM-423/427/460", () => {
  it("dòng danh sách không mang paymentTerm / payment fields (key vắng) → vẫn parse", () => {
    expect(orderDtoSchema.safeParse(listRow).success).toBe(true);
  });

  it("paymentTerm: lạ → null (KHÔNG UNKNOWN); đã biết giữ nguyên; null → null; vắng → undefined", () => {
    const parse = (paymentTerm: unknown) =>
      orderDtoSchema.parse({ ...apiOrder, paymentTerm }).paymentTerm;
    expect(parse("COD")).toBeNull();
    expect(parse("INSTALLMENT")).toBeNull();
    for (const term of ["PREPAID", "DEPOSIT", "CREDIT"] as const) expect(parse(term)).toBe(term);
    expect(parse(null)).toBeNull();
    // Vắng key (Jackson non_null) → undefined ở DTO; toOrder chuẩn hoá về null (api.test)
    expect(orderDtoSchema.parse(listRow).paymentTerm).toBeUndefined();
  });

  it("sai KIỂU (không phải chuỗi) vẫn fail — chỉ chuỗi lạ mới được dung thứ", () => {
    expect(orderDtoSchema.safeParse({ ...apiOrder, status: 3 }).success).toBe(false);
    expect(orderDtoSchema.safeParse({ ...apiOrder, paymentTerm: 1 }).success).toBe(false);
  });

  it("đơn credit hold lồng status lạ → order.status UNKNOWN, cả bản ghi vẫn parse", () => {
    expect(
      creditHoldDtoSchema.parse({ ...hold, order: { ...hold.order, status: "PAYMENT_FAILED" } })
        .order.status,
    ).toBe("UNKNOWN");
  });

  // Lịch sử đơn: DTO của develop (`history-schemas.ts`, BE PR #150/#157) thay `orderStatusChangeDtoSchema`
  it("history: trạng thái PR #133 giữ nguyên; from / to lạ (hoặc mã đã bỏ) → UNKNOWN; from null giữ null", () => {
    const at = "2026-09-07T03:15:00Z";
    expect(
      orderHistoryEntryDtoSchema.parse({ from: "PACKED", to: "SHIPPED", occurredAt: at }).from,
    ).toBe("PACKED");
    expect(
      orderHistoryEntryDtoSchema.parse({ from: "CONFIRMED", to: "PICKING", occurredAt: at }).to,
    ).toBe("PICKING");
    expect(
      orderHistoryEntryDtoSchema.parse({ from: "IN_FULFILMENT", to: "SHIPPED", occurredAt: at })
        .from,
    ).toBe("UNKNOWN");
    expect(
      orderHistoryEntryDtoSchema.parse({ from: "CONFIRMED", to: "REVIEWING", occurredAt: at }).to,
    ).toBe("UNKNOWN");
    expect(
      orderHistoryEntryDtoSchema.parse({ from: null, to: "PENDING_PAYMENT", occurredAt: at }).from,
    ).toBeNull();
    // Bước đổi trạng thái thiếu `to` không đoán được → mục "unknown", không làm hỏng cả lịch sử
    expect(
      toOrderHistoryEntry(orderHistoryEntryDtoSchema.parse({ from: null, occurredAt: at })).kind,
    ).toBe("unknown");
  });

  it("history: bước đầu không có key `from`", () => {
    expect(
      orderHistoryEntryDtoSchema.parse({
        to: "PENDING_PAYMENT",
        occurredAt: "2026-09-07T03:15:00Z",
      }).from,
    ).toBeUndefined();
  });
});

describe("ProductionOrder (GET /production-orders, BE ProductionOrderController#list, docs 17 §4.3)", () => {
  // Hình thật của BE `ProductionOrderResponse` (Jackson non_null: expectedCompletionDate / note / history… vắng)
  const order = {
    id: "0b0b0b0b-0000-4000-8000-000000000001",
    code: "PRD-20261020-0001",
    salesOrderId: "5e5e5e5e-0000-4000-8000-000000000001",
    deliveryBatchId: "5e5e5e5e-0000-4000-8000-000000000009",
    customerId: "5e5e5e5e-0000-4000-8000-000000000003",
    producerId: "9a9a9a9a-0000-4000-8000-000000000001",
    receivingWarehouseId: "8f8f8f8f-0000-4000-8000-000000000001",
    needByDate: "2026-11-05",
    status: "SENT",
    sampleApprovalRequired: true,
    sampleRequiredByDefault: true,
    currency: "VND",
    capacityComputed: true,
    lines: [
      {
        id: "0c0c0c0c-0000-4000-8000-000000000001",
        orderLineId: "5e5e5e5e-0000-4000-8000-000000000002",
        sku: "CUP-12OZ-WHT-KH01",
        cartons: 10,
        unitsPerCarton: 50,
        totalUnits: 500,
        designSnapshotId: "c0ffee00-0000-4000-8000-000000000001",
        receivedCartons: 0,
      },
    ],
    version: 3,
  };
  const page = (items: unknown[]) => ({
    items,
    page: 0,
    size: 200,
    totalElements: items.length,
    totalPages: items.length ? 1 : 0,
    hasNext: false,
    hasPrevious: false,
  });

  it("field null bị bỏ khỏi JSON (non_null) vẫn parse; field thừa của BE bị bỏ", () => {
    const parsed = productionOrderDtoSchema.parse(order);
    expect(parsed.expectedCompletionDate).toBeUndefined();
    expect(parsed).not.toHaveProperty("producerId");
    expect(parsed.lines[0]).toMatchObject({ cartons: 10, receivedCartons: 0 });
  });

  it("mọi trạng thái docs 17 §5.3 parse được, kể cả Sample Pending và Partially Received", () => {
    const parsed = productionOrderPageDtoSchema.parse(
      page([
        { ...order, status: "SAMPLE_PENDING", expectedCompletionDate: "2026-11-03" },
        { ...order, id: "0b0b0b0b-0000-4000-8000-000000000002", status: "PARTIALLY_RECEIVED" },
      ]),
    );
    expect(parsed.items.map((item) => item.status)).toEqual([
      "SAMPLE_PENDING",
      "PARTIALLY_RECEIVED",
    ]);
    expect(parsed.items[0]?.expectedCompletionDate).toBe("2026-11-03");
  });

  it("trang rỗng (salesOrderId không có Đơn sản xuất) là hợp lệ", () => {
    expect(productionOrderPageDtoSchema.parse(page([])).items).toEqual([]);
  });

  it("status cũ của lệnh sản xuất nội bộ (PRINTING) → fail; thiếu lines → fail; mảng trần → fail", () => {
    expect(productionOrderDtoSchema.safeParse({ ...order, status: "PRINTING" }).success).toBe(
      false,
    );
    const { lines: _lines, ...noLines } = order;
    expect(productionOrderDtoSchema.safeParse(noLines).success).toBe(false);
    expect(productionOrderPageDtoSchema.safeParse([order]).success).toBe(false);
  });
});

describe("CreditPositionResponse (GET /orders/credit-position/{customerId}, BE 438fe6fb)", () => {
  it("B. parse đúng hình BE; khách không bán trả sau: field null bị bỏ khỏi JSON vẫn parse", () => {
    expect(creditPositionDtoSchema.parse(apiCreditPosition)).toMatchObject({
      creditLimit: 1_000_000,
      availableCredit: 200_000,
      hasOverdue: false,
    });
    const noCredit = {
      customerId: apiOrder.customerId,
      exposure: 0,
      currency: "VND",
      hasOverdue: false,
      overdueAmount: 0,
    };
    const parsed = creditPositionDtoSchema.parse(noCredit);
    expect(parsed.creditLimit).toBeUndefined();
    expect(parsed.availableCredit).toBeUndefined();
    expect(parsed.oldestOverdueDueDate).toBeUndefined();
  });

  it("DS-02b: khách quá hạn — số quá hạn và ngày cũ nhất", () => {
    const parsed = creditPositionDtoSchema.parse({
      ...apiCreditPosition,
      creditLimit: 300_000_000,
      creditTermDays: 15,
      hasOverdue: true,
      overdueAmount: 41_195_000,
      oldestOverdueDueDate: "2026-11-02",
    });
    expect(parsed).toMatchObject({ overdueAmount: 41_195_000, oldestOverdueDueDate: "2026-11-02" });
  });

  it("C. thiếu field bắt buộc (exposure / currency / hasOverdue / customerId) → fail", () => {
    for (const key of ["exposure", "currency", "hasOverdue", "customerId"]) {
      const broken: Record<string, unknown> = { ...apiCreditPosition };
      delete broken[key];
      expect(creditPositionDtoSchema.safeParse(broken).success, key).toBe(false);
    }
  });
});

describe("ContractView CT2 — số đợt dự kiến của báo giá (HOP-DONG-API-2 §C2)", () => {
  it("đọc plannedDeliveryBatches và scheduleWarning; BE cũ / bản của khách không có thì null", () => {
    const withPlan = salesContractDtoSchema.parse({
      ...contractDraft,
      plannedDeliveryBatches: 3,
      scheduleWarning: { plannedDeliveryBatches: 3, scheduledBatches: 2 },
    });
    expect(withPlan.plannedDeliveryBatches).toBe(3);
    expect(withPlan.scheduleWarning).toEqual({ plannedDeliveryBatches: 3, scheduledBatches: 2 });
    const old = salesContractDtoSchema.parse(contractDraft);
    expect(old.plannedDeliveryBatches).toBeNull();
    expect(old.scheduleWarning).toBeNull();
  });

  it("lệch số đợt chỉ là cảnh báo của bản NHÁP: hợp đồng đã gửi không còn nhắc", () => {
    const draft = salesContractDtoSchema.parse({ ...contractDraft, plannedDeliveryBatches: 3 });
    expect(contractBatchPlanMismatch(draft)).toEqual({ planned: 3, scheduled: 2 });
    const sent = salesContractDtoSchema.parse({ ...contractSent, plannedDeliveryBatches: 3 });
    expect(contractBatchPlanMismatch(sent)).toBeNull();
    const equal = salesContractDtoSchema.parse({ ...contractDraft, plannedDeliveryBatches: 2 });
    expect(contractBatchPlanMismatch(equal)).toBeNull();
  });
});
