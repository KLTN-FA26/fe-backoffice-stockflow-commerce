/**
 * Báo giá theo thùng (WF-02 pha A) — store in-memory + hình response của BE (`QuoteService.view`, `QuoteWebMapper`,
 * origin/develop). Seed: `QT-20261120-9001` (V20261124000600 §5, đã chuyển thành `SO-20261120-900001`) và
 * `QT-20261202-9002` (V20261203000100 §1, đã chuyển thành `SO-20261202-900002`); ngày tính lùi từ bây giờ như seed tính
 * từ `NOW()`. Luật lập / sửa / gửi / trả lời / chuyển đơn ở `mock-quote-rules.ts`.
 */

import { findWf02Order, orderTotal, WF02_SEED_ORDERS } from "./mock-contract-orders";
import { findMockCustomer } from "./mock-customer-store";
import {
  mergeAsksWaitingOn,
  quoteAmendmentView,
  resetQuoteAmendmentMockStore,
  supplementOf,
} from "./mock-quote-amendment-store";
import { mockBatchAmounts } from "./mock-quote-batch-amounts";
import { mockPricingRequests } from "./mock-pricing-request-store";
import { quoteDealView } from "./mock-quote-deal-fields";
import { percentOf } from "./mock-quote-money";
import { priceReviewView } from "./mock-quote-price-review";
import { priceReviewSeedQuote } from "./mock-quote-seed-review";
import { quoteProjectRow, quoteProjectView } from "./mock-quote-project";
import {
  addDays,
  instantFromNow,
  taxRateOn,
  TSM_SKU,
  vnDay,
  WF02_DEMO_CUSTOMER_ID,
  WF02_TSM_CUSTOMER_ID,
  WF02_USERS,
  wf02Sku,
  XANH_SKU,
} from "./mock-quote-seed";

import type { MockAddressSnapshot } from "./mock-quote-address-book";
import type { MockPriceReview } from "./mock-quote-price-review";
import type { MockQuoteProjectState } from "./mock-quote-project";
import type { QuoteApiStatus, QuoteFeeKind } from "@/constants";

export interface MockQuoteTier {
  minQuantity: number;
  unitPrice: number;
}

export interface MockQuoteLine {
  id: string;
  lineNo: number;
  sku: string;
  cartons: number;
  unitsPerCarton: number;
  /** Sắp tăng dần theo `minQuantity`; rỗng = chưa định giá (BE `QuoteLine.priced`). */
  tiers: MockQuoteTier[];
  /** F3: the price of one carton Sales typed; null on lines priced in tiers. */
  cartonPrice?: number | null;
  taxClass: string | null;
  taxRate: number | null;
  acceptedCartons: number | null;
  acceptedUnitPrice: number | null;
  /** HOP-DONG-API 2026-12-18 §6.7: cartons per batch, the pricing request's. */
  batchCartons?: number[] | null;
  /** Pricing plan §4: the surcharge per carton the customer reads, with its reason. */
  cartonSurchargePerCarton?: number | null;
  cartonSurchargeReason?: string | null;
}

export interface MockQuoteFee {
  id: string;
  kind: QuoteFeeKind;
  sku: string | null;
  /** null = phí khuôn hệ thống tự thêm, Sale chưa nhập tiền (14 BR-17). */
  amount: number | null;
  taxClass: string | null;
  taxRate: number | null;
  /** CARTON_SURCHARGE (pricing plan §4): the reason, the surcharge per carton and the cartons. */
  reason?: string | null;
  cartonSurchargePerCarton?: number | null;
  cartons?: number | null;
}

export interface MockQuoteTransition {
  revision: number;
  fromStatus: QuoteApiStatus | null;
  toStatus: QuoteApiStatus;
  reason: string | null;
  changedAt: string;
  changedBy: string | null;
}

export interface MockQuote extends MockQuoteProjectState {
  id: string;
  quoteNumber: string;
  requestId: string;
  customerId: string;
  status: QuoteApiStatus;
  revision: number;
  validUntil: string;
  terms: string | null;
  requestedDeliveryDate: string | null;
  /** BE `Quote.Offer.legacy`: lập theo phôi / thiết kế trước 4B-2, không bao giờ tạo đơn được (QD-16). Seed không có. */
  legacy?: boolean;
  /** F2: the customer's quote request this quote was drawn from — its lines keep their SKU. */
  sourceRequestId?: string | null;
  lines: MockQuoteLine[];
  fees: MockQuoteFee[];
  sentAt: string | null;
  sentBy: string | null;
  respondedAt: string | null;
  respondedBy: string | null;
  customerFeedback: string | null;
  cancellationReason: string | null;
  convertedOrderId: string | null;
  convertedAt: string | null;
  history: MockQuoteTransition[];
  createdAt: string;
  createdBy: string;
  /** JPA `@Version`: 0 khi lập, +1 mỗi lần lưu. */
  version: number;
  /** 14 BR-10: nháp đang chờ Quản lý kinh doanh duyệt giá (vẫn DRAFT). Seed không có. */
  priceReviewPending?: boolean;
  /** 14 BR-10: các lần gửi duyệt giá, cũ trước (BE `ordering.quote_price_review`). */
  priceReviews?: MockPriceReview[];
  /**
   * HOP-DONG-API 2026-12-18 §6.7 (`mock-quote-deal-fields.ts`): planned batches, the province, the delivery address and
   * its snapshot, and the pricing request the quote was drawn from. Seed quotes have none (legacy offers).
   */
  plannedDeliveryBatches?: number | null;
  deliveryProvinceCode?: string | null;
  deliveryProvinceName?: string | null;
  deliveryAddressId?: string | null;
  deliveryAddress?: MockAddressSnapshot | null;
  pricingRequest?: MockQuotePricingRequest | null;
  /** Internal: the warehouse an old quote named (a request's quote names none); only the order's `quotedWarehouse` reads it. */
  originWarehouseId?: string | null;
}

export interface MockQuotePricingRequest {
  id: string;
  requestNumber: string;
  revisionNo: number;
  status: string;
  pendingRevision?: { id: string; revisionNo: number; status: string } | null;
}

/** The dates of the pricing request a quote was drawn from (what the BE dates each batch with), if the mock has it. */
function requestDates(pricingRequestId: string) {
  const request = mockPricingRequests().find((row) => row.id === pricingRequestId);
  if (!request) return null;
  const dates = Array.isArray(request.deliveryDates) ? request.deliveryDates : [];
  return {
    deliveryDates: dates.filter((date): date is string => typeof date === "string"),
    requestedDeliveryDate:
      typeof request.requestedDeliveryDate === "string" ? request.requestedDeliveryDate : null,
    batchCount: typeof request.batchCount === "number" ? request.batchCount : 1,
  };
}

/* ── Giá (BE `QuoteLine`) ────────────────────────────────────────────── */

/** MOQ = bậc giá thấp nhất (14 BR-07). */
export const moqOf = (line: Pick<MockQuoteLine, "tiers">): number | null =>
  line.tiers[0]?.minQuantity ?? null;

/** Đơn giá một cái ở `cartons` thùng: bậc có điểm bắt đầu cao nhất không vượt `cartons` (gọi khi đã ≥ MOQ). */
export function priceFor(line: Pick<MockQuoteLine, "tiers">, cartons: number): number | null {
  let price: number | null = null;
  for (const tier of line.tiers) if (tier.minQuantity <= cartons) price = tier.unitPrice;
  return price;
}

/** Thùng đề xuất của một SKU trên cả báo giá (mỗi SKU một dòng, 14 BR-22). */
export const cartonsOfSku = (
  lines: readonly Pick<MockQuoteLine, "sku" | "cartons">[],
  sku: string,
) => lines.filter((line) => line.sku === sku).reduce((sum, line) => sum + line.cartons, 0);

/** BE `Quote.statusAt`: báo giá đã gửi quá hạn hiệu lực đọc là EXPIRED. */
export const statusAt = (quote: MockQuote, now: number = Date.now()): QuoteApiStatus =>
  quote.status === "SENT" && now >= Date.parse(quote.validUntil) ? "EXPIRED" : quote.status;

/* ── Seed ────────────────────────────────────────────────────────────── */

const SEED_TERMS = "Giá đã gồm in 2 màu; giao theo đợt trong hợp đồng.";

function seed(): MockQuote[] {
  const delivery = addDays(vnDay(), 21);
  const history = (
    sentAt: string,
    respondedAt: string,
    customerUser: string,
    convertedAt: string,
    orderNumber: string,
    createdAt: string,
  ): MockQuoteTransition[] => [
    {
      revision: 1,
      fromStatus: null,
      toStatus: "DRAFT",
      reason: null,
      changedAt: createdAt,
      changedBy: WF02_USERS.sales,
    },
    {
      revision: 1,
      fromStatus: "DRAFT",
      toStatus: "SENT",
      reason: null,
      changedAt: sentAt,
      changedBy: WF02_USERS.sales,
    },
    {
      revision: 1,
      fromStatus: "SENT",
      toStatus: "ACCEPTED",
      reason: null,
      changedAt: respondedAt,
      changedBy: customerUser,
    },
    {
      revision: 1,
      fromStatus: "ACCEPTED",
      toStatus: "CONVERTED",
      reason: orderNumber,
      changedAt: convertedAt,
      changedBy: WF02_USERS.sales,
    },
  ];
  const demo = {
    created: instantFromNow(-6 * 24),
    sent: instantFromNow(-6 * 24 + 3),
    responded: instantFromNow(-5 * 24),
    converted: instantFromNow(-4 * 24),
  };
  const tsm = {
    created: instantFromNow(-3 * 24),
    sent: instantFromNow(-3 * 24 + 1),
    responded: instantFromNow(-2 * 24),
    converted: instantFromNow(-24),
  };
  return [
    {
      id: "1600be93-80dd-a049-8727-200af2bff2b2",
      quoteNumber: "QT-20261120-9001",
      requestId: "c854ee54-fab5-e741-b0d1-5060f36af666",
      customerId: WF02_DEMO_CUSTOMER_ID,
      status: "CONVERTED",
      revision: 1,
      validUntil: instantFromNow(8 * 24),
      terms: SEED_TERMS,
      requestedDeliveryDate: delivery,
      lines: [
        {
          id: "da6509fe-e845-7288-d06c-59c021d25059",
          lineNo: 1,
          sku: XANH_SKU,
          cartons: 60,
          unitsPerCarton: 1000,
          tiers: [
            { minQuantity: 20, unitPrice: 1250 },
            { minQuantity: 50, unitPrice: 1150 },
            { minQuantity: 100, unitPrice: 1050 },
          ],
          // V20261124000600 ghi cứng VAT 10% trên dòng và phí
          taxClass: "STANDARD",
          taxRate: 10,
          acceptedCartons: 60,
          acceptedUnitPrice: 1150,
        },
      ],
      fees: [
        {
          id: "701bfb4e-89d8-7382-1816-c5a04c5652a0",
          kind: "PLATE_FEE",
          sku: XANH_SKU,
          amount: 1_500_000,
          taxClass: "STANDARD",
          taxRate: 10,
        },
      ],
      sentAt: demo.sent,
      sentBy: WF02_USERS.sales,
      respondedAt: demo.responded,
      respondedBy: WF02_USERS.demoCustomer,
      customerFeedback: null,
      cancellationReason: null,
      convertedOrderId: WF02_SEED_ORDERS.demo.orderId,
      convertedAt: demo.converted,
      history: history(
        demo.sent,
        demo.responded,
        WF02_USERS.demoCustomer,
        demo.converted,
        WF02_SEED_ORDERS.demo.orderNumber,
        demo.created,
      ),
      createdAt: demo.created,
      createdBy: "flyway",
      version: 3,
    },
    {
      id: "7a274b2e-a638-5f4d-9054-6f1cf706b719",
      quoteNumber: "QT-20261202-9002",
      requestId: "d972c03f-486c-a3cc-a022-c34b225694fd",
      customerId: WF02_TSM_CUSTOMER_ID,
      status: "CONVERTED",
      revision: 1,
      validUntil: instantFromNow(10 * 24),
      terms: SEED_TERMS,
      requestedDeliveryDate: delivery,
      lines: [
        {
          id: "6c86b5b0-5dae-5caf-a782-54f9b85d3cba",
          lineNo: 1,
          sku: TSM_SKU,
          cartons: 60,
          unitsPerCarton: 1000,
          tiers: [
            { minQuantity: 20, unitPrice: 1300 },
            { minQuantity: 50, unitPrice: 1200 },
            { minQuantity: 100, unitPrice: 1100 },
          ],
          // V20261203000100: thuế suất STANDARD của ngày dựng DB; SKU đã sản xuất → không phí khuôn
          taxClass: "STANDARD",
          taxRate: taxRateOn("STANDARD", vnDay()),
          acceptedCartons: 60,
          acceptedUnitPrice: 1200,
        },
      ],
      fees: [],
      sentAt: tsm.sent,
      sentBy: WF02_USERS.sales,
      respondedAt: tsm.responded,
      respondedBy: WF02_USERS.tsmCustomer,
      customerFeedback: null,
      cancellationReason: null,
      convertedOrderId: WF02_SEED_ORDERS.tsm.orderId,
      convertedAt: tsm.converted,
      history: history(
        tsm.sent,
        tsm.responded,
        WF02_USERS.tsmCustomer,
        tsm.converted,
        WF02_SEED_ORDERS.tsm.orderNumber,
        tsm.created,
      ),
      createdAt: tsm.created,
      createdBy: WF02_USERS.sales,
      version: 3,
    },
    {
      // F2 / F3 (03/12/2026): a draft drawn from the customer's quote request, priced by the carton — the SKU stays
      // locked on the form. Mock-only: the seed of the BE has no such draft.
      id: "3b0d2f6e-5c1a-4f7e-9a2b-8c4d6e1f0a93",
      quoteNumber: "QT-20261203-9003",
      requestId: "5e8f1a2b-3c4d-4e5f-8a9b-0c1d2e3f4a5b",
      customerId: WF02_TSM_CUSTOMER_ID,
      status: "DRAFT",
      revision: 1,
      validUntil: instantFromNow(14 * 24),
      terms: SEED_TERMS,
      requestedDeliveryDate: delivery,
      sourceRequestId: "9c2b7d4e-1f3a-4b5c-8d6e-7f8a9b0c1d2e",
      lines: [
        {
          id: "c41e8a07-2b3d-4f5e-9a6b-1c2d3e4f5a6b",
          lineNo: 1,
          sku: TSM_SKU,
          cartons: 40,
          unitsPerCarton: 1000,
          tiers: [{ minQuantity: 40, unitPrice: 1250 }],
          cartonPrice: 1_250_000,
          taxClass: "STANDARD",
          taxRate: taxRateOn("STANDARD", vnDay()),
          acceptedCartons: null,
          acceptedUnitPrice: null,
        },
      ],
      fees: [],
      sentAt: null,
      sentBy: null,
      respondedAt: null,
      respondedBy: null,
      customerFeedback: null,
      cancellationReason: null,
      convertedOrderId: null,
      convertedAt: null,
      history: [
        {
          revision: 1,
          fromStatus: null,
          toStatus: "DRAFT",
          reason: null,
          changedAt: instantFromNow(-2),
          changedBy: WF02_USERS.sales,
        },
      ],
      createdAt: instantFromNow(-2),
      createdBy: WF02_USERS.sales,
      version: 0,
    },
    // Vòng kiểm 3: một nháp chờ Quản lý kinh doanh duyệt giá
    priceReviewSeedQuote(SEED_TERMS),
  ];
}

let quotes: MockQuote[] | null = null;
export const mockQuotes = (): MockQuote[] => (quotes ??= seed());

export function resetQuoteMockStore(): void {
  quotes = null;
  resetQuoteAmendmentMockStore();
}

export const findMockQuote = (id: string) => mockQuotes().find((q) => q.id === id);

/** BE `QuoteRepositoryAdapter.nextNumber`: `QT-yyyyMMdd-` + số thứ tự trong ngày, 4 chữ số. */
export function nextQuoteNumber(): string {
  const prefix = `QT-${vnDay().replace(/-/g, "")}-`;
  const used = mockQuotes().filter((q) => q.quoteNumber.startsWith(prefix)).length;
  return `${prefix}${String(used + 1).padStart(4, "0")}`;
}

/* ── Response (BE `QuoteResponse`) ────────────────────────────────────── */

/** BE `TotalsBuilder`: phần nào chưa có (giá, tiền phí, thuế suất) thì tổng đó null. */
interface Totals {
  subtotal: number | null;
  fees: number | null;
  tax: number | null;
}
const add = (sum: number | null, part: number | null) =>
  sum === null || part === null ? null : sum + part;

/**
 * Như BE `TotalsBuilder` + Jackson `non_null`: chỉ giữ phần đã có; `total` chỉ khi đủ ba phần. Dòng chưa giá cho
 * `{fees: 0}` (không có `subtotal`, `tax`, `total`) — FE phải đọc được dạng này.
 */
function complete(totals: Totals) {
  const { subtotal, fees, tax } = totals;
  return {
    ...(subtotal === null ? {} : { subtotal }),
    ...(fees === null ? {} : { fees }),
    ...(tax === null ? {} : { tax }),
    ...(subtotal === null || fees === null || tax === null ? {} : { total: subtotal + fees + tax }),
  };
}

/**
 * #286: tên / mã khách kèm id (mã = mã số thuế như `wf02OrderResponse`) và tên người kèm `xxxBy`. Mock chỉ biết tên tài
 * khoản khách (họ tên khách của báo giá); nhân viên không có tên trong dữ liệu mock → bỏ (BE `non_null`), không bịa.
 */
function namesOf(quote: MockQuote) {
  const customer = findMockCustomer(quote.customerId);
  const userName = (userId: string | null) =>
    customer && userId !== null && customer.userId === userId ? customer.fullName : null;
  return {
    customer: {
      ...(customer ? { customerName: customer.fullName } : {}),
      ...(customer?.taxCode ? { customerCode: customer.taxCode } : {}),
    },
    userName,
  };
}

export function quoteView(quote: MockQuote) {
  // BE: báo giá đã qua nháp mà dòng thiếu thuế suất là báo giá trước 4B-3 → thuế 0; chỉ nháp mới "chưa biết"
  const untaxed = quote.status !== "DRAFT" && quote.lines.some((line) => line.taxRate === null);
  const taxOf = (net: number | null, rate: number | null) =>
    net === null ? null : untaxed ? 0 : rate === null ? null : percentOf(net, rate);
  const accepted = quote.lines.length > 0 && quote.lines.every((l) => l.acceptedCartons !== null);
  const proposedTotals: Totals = { subtotal: 0, fees: 0, tax: 0 };
  const acceptedTotals: Totals = { subtotal: 0, fees: 0, tax: 0 };
  const lines = quote.lines.map((line) => {
    const moq = moqOf(line);
    const proposedPrice = moq === null ? null : priceFor(line, cartonsOfSku(quote.lines, line.sku));
    const proposedNet =
      proposedPrice === null ? null : line.cartons * line.unitsPerCarton * proposedPrice;
    const proposedTax = taxOf(proposedNet, line.taxRate);
    const acceptedUnits =
      line.acceptedCartons === null ? null : line.acceptedCartons * line.unitsPerCarton;
    const acceptedNet =
      acceptedUnits === null || line.acceptedUnitPrice === null
        ? null
        : acceptedUnits * line.acceptedUnitPrice;
    const acceptedTax = taxOf(acceptedNet, line.taxRate);
    proposedTotals.subtotal = add(proposedTotals.subtotal, proposedNet);
    proposedTotals.tax = add(proposedTotals.tax, proposedTax);
    acceptedTotals.subtotal = add(acceptedTotals.subtotal, acceptedNet);
    acceptedTotals.tax = add(acceptedTotals.tax, acceptedTax);
    return {
      id: line.id,
      lineNo: line.lineNo,
      measure: "CARTON",
      sku: line.sku,
      cartons: line.cartons,
      unitsPerCarton: line.unitsPerCarton,
      units: line.cartons * line.unitsPerCarton,
      priced: moq !== null,
      moq,
      tiers: line.tiers,
      // BE-API F3: the carton price read back = unit price at the line's cartons × units per carton.
      cartonPrice: proposedPrice === null ? null : proposedPrice * line.unitsPerCarton,
      acceptedCartonPrice:
        line.acceptedUnitPrice === null ? null : line.acceptedUnitPrice * line.unitsPerCarton,
      proposedUnitPrice: proposedPrice,
      proposedLineTotal: proposedNet,
      acceptedCartons: line.acceptedCartons,
      acceptedUnits,
      acceptedUnitPrice: line.acceptedUnitPrice,
      acceptedLineTotal: acceptedNet,
      taxClass: line.taxClass,
      taxRate: line.taxRate,
      proposedTax,
      acceptedTax,
      batchCartons: line.batchCartons ?? null,
      cartonSurchargePerCarton: line.cartonSurchargePerCarton ?? null,
      cartonSurchargeReason: line.cartonSurchargeReason ?? null,
    };
  });
  const fees = quote.fees.map((fee) => {
    const tax =
      fee.amount === null || fee.taxRate === null ? null : percentOf(fee.amount, fee.taxRate);
    for (const totals of [proposedTotals, acceptedTotals]) {
      totals.fees = add(totals.fees, fee.amount);
      totals.tax = add(totals.tax, tax);
    }
    return { ...fee, tax };
  });
  const proposed = complete(proposedTotals);
  const acceptedView = accepted ? complete(acceptedTotals) : null;
  const order = quote.convertedOrderId ? findWf02Order(quote.convertedOrderId) : undefined;
  const names = namesOf(quote);
  return {
    id: quote.id,
    quoteNumber: quote.quoteNumber,
    customerId: quote.customerId,
    ...names.customer,
    status: statusAt(quote),
    revision: quote.revision,
    validUntil: quote.validUntil,
    terms: quote.terms,
    ...quoteDealView(quote),
    batchAmounts: quote.pricingRequest
      ? mockBatchAmounts(
          lines,
          fees,
          quote.plannedDeliveryBatches ?? 1,
          requestDates(quote.pricingRequest.id),
        )
      : [],
    requestedDeliveryDate: quote.requestedDeliveryDate,
    legacy: quote.legacy ?? false,
    sourceRequestId: quote.sourceRequestId ?? null,
    lines,
    fees,
    priced: quote.lines.every((line) => line.tiers.length > 0),
    proposed,
    accepted: acceptedView,
    proposedTotal: proposed?.total ?? null,
    acceptedTotal: acceptedView?.total ?? null,
    sentAt: quote.sentAt,
    sentBy: quote.sentBy,
    sentByName: names.userName(quote.sentBy),
    respondedAt: quote.respondedAt,
    respondedBy: quote.respondedBy,
    respondedByName: names.userName(quote.respondedBy),
    customerFeedback: quote.customerFeedback,
    cancellationReason: quote.cancellationReason,
    convertedOrder: order
      ? {
          orderId: order.orderId,
          orderNumber: order.orderNumber,
          status: order.status,
          total: orderTotal(order),
        }
      : null,
    convertedAt: quote.convertedAt,
    history: quote.history.map((step) => ({
      ...step,
      changedByName: names.userName(step.changedBy),
    })),
    createdAt: quote.createdAt,
    createdBy: quote.createdBy,
    createdByName: names.userName(quote.createdBy),
    version: quote.version,
    ...priceReviewView(quote),
    ...quoteProjectView(quote),
    // Flow audit 2026-12-03 §4, §6: yêu cầu gộp đang chờ, phần báo giá bổ sung.
    ...quoteAmendmentView(quote),
  };
}

/** BE `QuoteRowResponse` — dòng danh sách. */
export const quoteRow = (quote: MockQuote) => ({
  kind: supplementOf(quote.id) ? "SUPPLEMENT" : "STANDARD",
  baseQuoteId: supplementOf(quote.id)?.baseQuoteId ?? null,
  id: quote.id,
  quoteNumber: quote.quoteNumber,
  customerId: quote.customerId,
  ...namesOf(quote).customer,
  status: statusAt(quote),
  revision: quote.revision,
  validUntil: quote.validUntil,
  sentAt: quote.sentAt,
  convertedOrderId: quote.convertedOrderId,
  convertedOrderNumber: quote.convertedOrderId
    ? (findWf02Order(quote.convertedOrderId)?.orderNumber ?? null)
    : null,
  createdAt: quote.createdAt,
  version: quote.version,
  priceReviewPending: quote.priceReviewPending ?? false,
  // Q7: on a DRAFT, the merge asks blocking its send / price approval; 0 for any other status.
  pendingMergeAskCount: statusAt(quote) === "DRAFT" ? mergeAsksWaitingOn(quote.id) : 0,
  ...rowSummary(quote),
  ...quoteProjectRow(quote),
});

/**
 * R5-2 (BE `QuoteRowResponse`): the total with VAT as the detail adds it up — the accepted total once accepted, else the
 * proposed one (null while not priced) — the line count, the first line's design name else its SKU, and the status of
 * the order the quote became (null exactly when there is no order). Jackson `non_null`: nulls left out.
 */
function rowSummary(quote: MockQuote) {
  const view = quoteView(quote);
  const total = view.acceptedTotal ?? view.proposedTotal;
  const first = quote.lines[0];
  const order = quote.convertedOrderId ? findWf02Order(quote.convertedOrderId) : undefined;
  return {
    ...(total == null ? {} : { total }),
    lineCount: quote.lines.length,
    ...(first ? { firstItemName: wf02Sku(first.sku)?.name ?? first.sku } : {}),
    ...(order ? { convertedOrderStatus: order.status } : {}),
  };
}
