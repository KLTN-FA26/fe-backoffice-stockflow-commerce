/**
 * Luật báo giá theo thùng của BE (`Quote`, `QuoteLine`, `QuoteFee`, `QuoteService` — origin/develop) cho mock: kiểm body
 * (bean validation của `QuoteRequests`), dựng phần chào giá (`QuoteService.offer`: SKU riêng của khách, bậc giá lấy từ giá
 * riêng khi bỏ trống, phí khuôn tự thêm cho SKU sản xuất lần đầu, VAT theo ngày), rồi các bước vòng đời. Thông báo lấy
 * nguyên văn `messages_vi.properties` (`refusal.quote.*`). Mỗi hàm kiểm hết rồi mới đổi báo giá.
 */

import { QUOTE_FEE_KINDS } from "@/constants";

import { placeQuotedOrder } from "./mock-contract-orders";
import { mockBandAt } from "./mock-cost-store";
import { findMockCustomer } from "./mock-customer-store";
import { supplementOf } from "./mock-quote-amendment-store";
import { mergeAsksWaitingOn } from "./mock-quote-amendment-store";
import { recordSentSnapshot } from "./mock-quote-budget";
import {
  conversionAddress,
  readQuoteFreight,
  requireConversionAddress,
  requireFreightSendable,
} from "./mock-quote-freight-fields";
import { viDateTime, viNumber, wholeNumber } from "./mock-quote-money";
import {
  decide,
  pendingReview,
  priceCheckOf,
  refuseWhilePending,
  submitForPriceReview,
} from "./mock-quote-price-review";
import { bindProject, createProject, requireInProject } from "./mock-quote-project";
import { NOT_FOUND_MESSAGE, refuse, refuseInvalid, VALIDATION_MESSAGE } from "./mock-quote-refusal";
import { taxRateOn, vnDay, WF02_DEMO_CUSTOMER_ID, WF02_USERS, wf02Sku } from "./mock-quote-seed";
import {
  cartonsOfSku,
  findMockQuote,
  mockQuotes,
  moqOf,
  nextQuoteNumber,
  priceFor,
  statusAt,
} from "./mock-quote-store";
import { cartonSurchargeFees, readCartonSurcharge, readPlateTaxRate } from "./mock-quote-surcharge";
import { isUuidText, text } from "./mock-route-utils";

import type { MockActor } from "./mock-quote-price-review";
import type { MockFieldError } from "./mock-quote-refusal";
import type { MockQuote, MockQuoteFee, MockQuoteLine, MockQuoteTier } from "./mock-quote-store";
import type { QuoteApiStatus, QuoteFeeKind } from "@/constants";

/** BE `QuoteLine.MAX_UNITS`. */
const MAX_UNITS = 10_000_000;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** BE `QuoteStatus.canTransitionTo`. */
const TRANSITIONS: Readonly<Record<QuoteApiStatus, readonly QuoteApiStatus[]>> = {
  DRAFT: ["SENT", "CANCELLED"],
  SENT: ["ACCEPTED", "CHANGES_REQUESTED", "EXPIRED", "DRAFT"],
  CHANGES_REQUESTED: ["DRAFT"],
  ACCEPTED: ["CONVERTED", "CANCELLED"],
  EXPIRED: [],
  CANCELLED: [],
  CONVERTED: [],
};

const asRecord = (value: unknown): Record<string, unknown> =>
  value !== null && typeof value === "object" ? (value as Record<string, unknown>) : {};
const isKind = (value: unknown): value is QuoteFeeKind =>
  (QUOTE_FEE_KINDS as readonly unknown[]).includes(value);
function conflict(code: string, message: string, details?: Record<string, unknown>): never {
  return refuse(409, code, message, [], details);
}

/* ── Body (bean validation của `QuoteRequests`) ──────────────────────── */

interface DraftLine {
  sku: string;
  cartons: number;
  tiers: MockQuoteTier[] | null;
  /** F3: the price of one carton (BE-API flow-audit-2026-12-03); wins over `tiers`. */
  cartonPrice: number | null;
  batchCartons: number[] | null;
  shippingSurchargePerCarton: number | null;
  cartonSurchargePerCarton: number | null;
  cartonSurchargeReason: string | null;
}
interface DraftFee {
  kind: QuoteFeeKind | null;
  sku: string | null;
  amount: number | null;
  taxRate: number | null;
}
interface Draft {
  validUntil: string;
  terms: string | null;
  requestedDeliveryDate: string | null;
  lines: DraftLine[];
  fees: DraftFee[];
}

function readLines(raw: unknown, errors: MockFieldError[]): DraftLine[] {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > 50) {
    errors.push({ field: "lines", message: "Báo giá có từ 1 đến 50 dòng.", code: "Size" });
    return [];
  }
  return raw.map((item, i) => {
    const line = asRecord(item);
    const sku = text(line.sku);
    if (!sku) errors.push({ field: `lines[${i}].sku`, message: "Cần SKU.", code: "NotBlank" });
    const cartons = wholeNumber(line.cartons, 1);
    if (cartons === null)
      errors.push({ field: `lines[${i}].cartons`, message: "Ít nhất 1 thùng.", code: "Min" });
    let tiers: MockQuoteTier[] | null = null;
    if (Array.isArray(line.tiers) && line.tiers.length > 0) {
      if (line.tiers.length > 20)
        errors.push({ field: `lines[${i}].tiers`, message: "Tối đa 20 bậc giá.", code: "Size" });
      tiers = line.tiers.map((t, j) => {
        const tier = asRecord(t);
        const minQuantity = wholeNumber(tier.minQuantity, 1);
        const unitPrice = wholeNumber(tier.unitPrice, 1);
        if (minQuantity === null)
          errors.push({
            field: `lines[${i}].tiers[${j}].minQuantity`,
            message: "Bậc giá bắt đầu từ 1 thùng trở lên.",
            code: "Min",
          });
        if (unitPrice === null)
          errors.push({
            field: `lines[${i}].tiers[${j}].unitPrice`,
            message: "Đơn giá là số tiền VND nguyên, lớn hơn 0.",
            code: "DecimalMin",
          });
        return { minQuantity: minQuantity ?? 0, unitPrice: unitPrice ?? 0 };
      });
    }
    // HOP-DONG-API shipping-fee §1.2 / §1.6: kept as sent; the mock does not re-check the batch rules.
    const batchCartons = Array.isArray(line.batchCartons)
      ? line.batchCartons.map((value) => wholeNumber(value, 0) ?? 0)
      : null;
    const shippingSurchargePerCarton = wholeNumber(line.shippingSurchargePerCarton, 0);
    const cartonPrice = line.cartonPrice == null ? null : wholeNumber(line.cartonPrice, 1);
    if (line.cartonPrice != null && cartonPrice === null)
      errors.push({
        field: `lines[${i}].cartonPrice`,
        message: "Giá một thùng là số tiền VND nguyên, lớn hơn 0.",
        code: "Min",
      });
    if (cartonPrice !== null && tiers)
      errors.push({
        field: `lines[${i}].cartonPrice`,
        message: "Gửi giá một thùng hoặc bậc giá, không gửi cả hai.",
        code: "CartonPriceWithTiers",
      });
    return {
      sku: sku.toUpperCase(),
      cartons: cartons ?? 0,
      tiers,
      cartonPrice,
      batchCartons,
      shippingSurchargePerCarton,
      ...readCartonSurcharge(item, i, errors),
    };
  });
}

function readFees(raw: unknown, errors: MockFieldError[]): DraftFee[] {
  if (raw === undefined || raw === null) return [];
  if (!Array.isArray(raw) || raw.length > 51) {
    errors.push({ field: "fees", message: "Tối đa 51 dòng phí.", code: "Size" });
    return [];
  }
  return raw.map((item, i) => {
    const fee = asRecord(item);
    let amount: number | null = null;
    if (fee.amount !== undefined && fee.amount !== null) {
      amount = wholeNumber(fee.amount, 0);
      if (amount === null)
        errors.push({
          field: `fees[${i}].amount`,
          message: "Số tiền VND nguyên, từ 0 trở lên.",
          code: "Digits",
        });
    }
    return {
      kind: isKind(fee.kind) ? fee.kind : null,
      sku: text(fee.sku).toUpperCase() || null,
      amount,
      taxRate: readPlateTaxRate(item, i, errors),
    };
  });
}

function readDraft(body: Record<string, unknown>, errors: MockFieldError[]): Draft {
  const validUntil = text(body.validUntil);
  if (!validUntil || Number.isNaN(Date.parse(validUntil)))
    errors.push({ field: "validUntil", message: "Cần hạn hiệu lực.", code: "NotNull" });
  const terms = text(body.terms);
  if (terms.length > 2000)
    errors.push({ field: "terms", message: "Điều khoản dài tối đa 2000 ký tự.", code: "Size" });
  const day = text(body.requestedDeliveryDate);
  if (day && !DAY.test(day))
    errors.push({ field: "requestedDeliveryDate", message: "Ngày không hợp lệ.", code: "Pattern" });
  return {
    validUntil: validUntil ? new Date(validUntil).toISOString() : "",
    terms: terms || null,
    requestedDeliveryDate: day || null,
    lines: readLines(body.lines, errors),
    fees: readFees(body.fees, errors),
  };
}

function readVersion(body: Record<string, unknown>, errors: MockFieldError[]): number {
  const version = wholeNumber(body.version, 0);
  if (version === null) errors.push({ field: "version", message: "Cần version.", code: "NotNull" });
  return version ?? -1;
}

function requireNoErrors(errors: MockFieldError[]): void {
  if (errors.length > 0) refuseInvalid(VALIDATION_MESSAGE, errors);
}

/* ── Khách, SKU, giá (QuoteService) ──────────────────────────────────── */

/** BE `requireNewWorkFor`: khách phải tồn tại và đang hoạt động. */
function requireNewWorkFor(customerId: string): void {
  const customer = findMockCustomer(customerId);
  if (!customer) refuse(404, "CUSTOMER_NOT_FOUND", "Không tìm thấy khách hàng");
  if (customer.status !== "ACTIVE")
    conflict(
      "CUSTOMER_NOT_ACTIVE",
      `Khách hàng đang ở trạng thái ${customer.status}: chỉ khách đang hoạt động mới nhận được báo giá.`,
    );
}

/** 14 BR-04: SKU của khách khác → 404 như không tồn tại; SKU không phải của khách → CUSTOMER_SKU_REQUIRED. */
function requireOwnSkus(customerId: string, skus: readonly string[]): void {
  const id = customerId.toLowerCase();
  if (skus.some((sku) => (wf02Sku(sku)?.ownerCustomerId ?? id) !== id))
    refuse(404, "VARIANT_NOT_FOUND", "Không tìm thấy biến thể");
  const foreign = skus.filter((sku) => !wf02Sku(sku));
  if (foreign.length === 0) return;
  refuse(
    409,
    "CUSTOMER_SKU_REQUIRED",
    `Dòng báo giá chỉ là SKU riêng của chính khách hàng, không phải ${foreign.join(", ")}.`,
    skus.flatMap((sku, i) =>
      wf02Sku(sku)
        ? []
        : [
            {
              field: `lines[${i}].sku`,
              message: `${sku} không phải SKU riêng của khách hàng này.`,
              code: "CUSTOMER_SKU_REQUIRED",
            },
          ],
    ),
  );
}

/**
 * ADR-0021 (BE `QuoteService.suggestedTiers`): a line Sales leave unpriced starts from its band's suggested price read
 * at the line's own cartons; with no band (no cost, cost expired, below the lowest break) it stays unpriced — the draft
 * saves, the send is refused.
 */
function defaultTiers(sku: string, cartons: number): MockQuoteTier[] {
  const reading = mockBandAt(sku, cartons);
  return reading.band ? [{ minQuantity: cartons, unitPrice: reading.band.suggested }] : [];
}

/** BE `QuoteLine.belowMoq` (F-03.1): thông báo có MOQ + `details` để FE tô dòng. */
function belowMoq(lineNo: number, sku: string, cartons: number, moq: number): never {
  return conflict(
    "QUOTE_BELOW_MOQ",
    `Dòng ${lineNo} (${sku}): ${cartons} thùng thấp hơn số lượng đặt tối thiểu (MOQ) là ${moq} thùng.`,
    { lineNo, sku, cartons, moq },
  );
}

/** BE `QuoteService.fees` (14 BR-17, BR-20): phí khuôn tự thêm cho SKU sản xuất lần đầu; tối đa một phí vận chuyển. */
function buildFees(given: readonly DraftFee[], skus: readonly string[], day: string) {
  const errors: MockFieldError[] = [];
  const plates = new Map<string, number | null>();
  let shipping: number | null = null;
  given.forEach((fee, i) => {
    const field = `fees[${i}]`;
    if (fee.kind === null) {
      errors.push({
        field: `${field}.kind`,
        message: "Dòng phí phải là phí khuôn / bản in hoặc phí vận chuyển.",
        code: "NotNull",
      });
    } else if (fee.kind === "SHIPPING_FEE") {
      if (shipping !== null || fee.amount === null)
        errors.push({
          field,
          message: "Chỉ có tối đa một dòng phí vận chuyển, kèm số tiền.",
          code: "SHIPPING_FEE",
        });
      else shipping = fee.amount;
    } else if (fee.sku === null || !skus.includes(fee.sku)) {
      errors.push({
        field: `${field}.sku`,
        message: "Phí khuôn / bản in phải dành cho một SKU có trên báo giá.",
        code: "PLATE_FEE",
      });
    } else if (wf02Sku(fee.sku)?.producedBefore) {
      errors.push({
        field: `${field}.sku`,
        message: `${fee.sku} đã từng sản xuất: đặt lại không có phí khuôn / bản in.`,
        code: "PLATE_FEE",
      });
    } else if (plates.has(fee.sku)) {
      errors.push({
        field: `${field}.sku`,
        message: `SKU ${fee.sku} chỉ có tối đa một dòng phí khuôn / bản in.`,
        code: "PLATE_FEE",
      });
    } else {
      plates.set(fee.sku, fee.amount);
    }
  });
  if (errors.length > 0) refuseInvalid("Các dòng phí chưa hợp lệ.", errors);
  if (shipping === 0) refuseInvalid("Phí vận chuyển là số tiền VND nguyên, lớn hơn 0.");
  const fees: MockQuoteFee[] = [...new Set(skus)]
    .filter((sku) => !wf02Sku(sku)?.producedBefore)
    .map((sku) => {
      const taxClass = wf02Sku(sku)?.taxClass ?? null;
      return {
        id: crypto.randomUUID(),
        kind: "PLATE_FEE",
        sku,
        amount: plates.get(sku) ?? null,
        taxClass,
        // Pricing plan §3: the rate Sales typed, else the class's rate on the day.
        taxRate:
          given.find((fee) => fee.kind === "PLATE_FEE" && fee.sku === sku)?.taxRate ??
          (taxClass === null ? null : taxRateOn(taxClass, day)),
      };
    });
  if (shipping !== null)
    fees.push({
      id: crypto.randomUUID(),
      kind: "SHIPPING_FEE",
      sku: null,
      amount: shipping,
      taxClass: "STANDARD",
      taxRate: taxRateOn("STANDARD", day),
    });
  return fees;
}

interface Offer {
  validUntil: string;
  terms: string | null;
  requestedDeliveryDate: string | null;
  lines: MockQuoteLine[];
  fees: MockQuoteFee[];
}

/**
 * F3 (option B): giá một cái của giá một thùng; không chia hết cho số cái / thùng → 400 `QUOTE_CARTON_PRICE_NOT_DIVISIBLE`
 * kèm `details.lines[]` và hai giá gần nhất chia hết (BE-API flow-audit-2026-12-03). Gửi kèm cả `tiers` → 400.
 */
function cartonUnitPrice(
  line: Pick<DraftLine, "cartonPrice" | "sku">,
  lineNo: number,
  unitsPerCarton: number,
): number {
  const price = line.cartonPrice ?? 0;
  if (unitsPerCarton <= 0) return price;
  const rest = price % unitsPerCarton;
  if (rest !== 0) {
    const lower = price - rest;
    refuse(
      400,
      "QUOTE_CARTON_PRICE_NOT_DIVISIBLE",
      `Dòng ${lineNo}: giá một thùng ${viNumber(price)} đ không chia hết cho ${viNumber(unitsPerCarton)} cái/thùng.`,
      [
        {
          field: `lines[${lineNo - 1}].cartonPrice`,
          message: "Giá một thùng phải chia hết cho số cái / thùng.",
          code: "CartonPriceNotDivisible",
        },
      ],
      {
        lines: [
          {
            index: lineNo - 1,
            sku: line.sku,
            unitsPerCarton,
            cartonPrice: price,
            lower: lower > 0 ? lower : null,
            higher: lower + unitsPerCarton,
          },
        ],
      },
    );
  }
  return price / unitsPerCarton;
}

/** BE `QuoteService.offer` + `Quote.Offer`: dòng mới (id mới) mỗi lần lập / sửa; nháp chưa có gì được chấp nhận. */
function buildOffer(customerId: string, draft: Draft): Offer {
  if (Date.parse(draft.validUntil) <= Date.now())
    refuseInvalid("Hạn hiệu lực của báo giá phải ở tương lai.");
  const skus = draft.lines.map((line) => line.sku);
  requireOwnSkus(customerId, skus);
  const today = vnDay();
  const lines = draft.lines.map((line, i): MockQuoteLine => {
    const seedSku = wf02Sku(line.sku);
    const unitsPerCarton = seedSku?.unitsPerCarton ?? 0;
    const lineNo = i + 1;
    const tiers =
      line.cartonPrice !== null
        ? [{ minQuantity: line.cartons, unitPrice: cartonUnitPrice(line, lineNo, unitsPerCarton) }]
        : line.tiers
          ? [...line.tiers].sort((a, b) => a.minQuantity - b.minQuantity)
          : defaultTiers(line.sku, line.cartons);
    if (line.cartons * unitsPerCarton > MAX_UNITS)
      refuseInvalid(
        `Dòng ${lineNo}: ${viNumber(line.cartons)} thùng vượt giới hạn (tối đa ${viNumber(MAX_UNITS)} cái).`,
      );
    const twice = tiers.find((t, j) => j > 0 && tiers[j - 1]?.minQuantity === t.minQuantity);
    if (twice)
      refuseInvalid(`Dòng ${lineNo} có hai bậc giá cùng bắt đầu từ ${twice.minQuantity} thùng.`);
    const taxClass = seedSku?.taxClass ?? null;
    return {
      id: crypto.randomUUID(),
      lineNo,
      sku: line.sku,
      cartons: line.cartons,
      unitsPerCarton,
      tiers,
      cartonPrice: line.cartonPrice,
      taxClass,
      taxRate: taxClass === null ? null : taxRateOn(taxClass, today),
      acceptedCartons: null,
      acceptedUnitPrice: null,
      batchCartons: line.batchCartons,
      shippingSurchargePerCarton: line.shippingSurchargePerCarton,
      cartonSurchargePerCarton: line.cartonSurchargePerCarton,
      cartonSurchargeReason: line.cartonSurchargeReason,
    };
  });
  const fees = buildFees(draft.fees, skus, today);
  // VC-1 / VC-2 (§1.6): with surcharges the shipping fee is Σ surcharge × cartons, never typed.
  const surcharged = draft.lines.filter((line) => line.shippingSurchargePerCarton !== null);
  if (surcharged.length > 0) {
    if (fees.some((fee) => fee.kind === "SHIPPING_FEE"))
      refuse(
        400,
        "QUOTE_SHIPPING_FEE_DERIVED",
        "Phí vận chuyển bằng tổng phụ phí theo thùng của các dòng, không nhập tay.",
      );
    const shipping = surcharged.reduce(
      (sum, line) => sum + (line.shippingSurchargePerCarton ?? 0) * line.cartons,
      0,
    );
    if (shipping > 0)
      fees.push({
        id: crypto.randomUUID(),
        kind: "SHIPPING_FEE",
        sku: null,
        amount: shipping,
        taxClass: "STANDARD",
        taxRate: taxRateOn("STANDARD", today),
      });
  }
  fees.push(
    ...cartonSurchargeFees(
      lines.map((line) => ({
        ...line,
        cartonSurchargePerCarton: line.cartonSurchargePerCarton ?? null,
        cartonSurchargeReason: line.cartonSurchargeReason ?? null,
      })),
    ),
  );
  if (draft.requestedDeliveryDate && draft.requestedDeliveryDate < today)
    refuseInvalid("Ngày giao khách yêu cầu không được ở quá khứ.");
  const twice = skus.find((sku, i) => skus.indexOf(sku) !== i);
  if (twice) refuseInvalid(`SKU ${twice} xuất hiện hai lần trong báo giá: mỗi SKU chỉ một dòng.`);
  for (const line of lines) {
    const moq = moqOf(line);
    const cartons = cartonsOfSku(lines, line.sku);
    if (moq !== null && cartons < moq) belowMoq(line.lineNo, line.sku, cartons, moq);
  }
  return { ...draft, lines, fees };
}

/* ── Vòng đời ────────────────────────────────────────────────────────── */

function record(
  quote: MockQuote,
  from: QuoteApiStatus | null,
  to: QuoteApiStatus,
  reason: string | null,
  by: string,
): void {
  quote.history.push({
    revision: quote.revision,
    fromStatus: from,
    toStatus: to,
    reason,
    changedAt: new Date().toISOString(),
    changedBy: by,
  });
}

function transitionRefused(quote: MockQuote, verb: string): never {
  return conflict(
    "INVALID_QUOTE_TRANSITION",
    `Báo giá ${quote.quoteNumber} đang ở trạng thái ${quote.status}: không thể ${verb} lúc này.`,
  );
}

function find(id: string): MockQuote {
  const quote = findMockQuote(id);
  if (!quote) refuse(404, "NOT_FOUND", NOT_FOUND_MESSAGE);
  return quote;
}

function requireVersion(quote: MockQuote, version: number): void {
  if (quote.version !== version)
    conflict(
      "OPTIMISTIC_LOCK",
      `Báo giá ${quote.quoteNumber} vừa được người khác thay đổi: tải lại rồi thử lại.`,
    );
}

/** `POST /quotes` — idempotent theo `requestId` (cùng khách → trả lại báo giá đã lập). */
export function createQuote(body: Record<string, unknown>): MockQuote {
  const errors: MockFieldError[] = [];
  const requestId = text(body.requestId);
  const customerId = text(body.customerId).toLowerCase();
  if (!isUuidText(requestId))
    errors.push({ field: "requestId", message: "Cần requestId.", code: "NotNull" });
  if (!isUuidText(customerId))
    errors.push({ field: "customerId", message: "Cần customerId.", code: "NotNull" });
  const draft = readDraft(body, errors);
  requireNoErrors(errors);
  const earlier = mockQuotes().find((q) => q.requestId === requestId);
  if (earlier) {
    if (earlier.customerId !== customerId)
      refuse(422, "IDEMPOTENCY_KEY_REUSED", "Mã yêu cầu này đã được dùng cho một yêu cầu khác");
    return earlier;
  }
  requireNewWorkFor(customerId);
  const projectId = createProject(customerId, body);
  const offer = buildOffer(customerId, draft);
  requireInProject(
    projectId,
    draft.lines.map((line) => line.sku),
  );
  const freight = readQuoteFreight(customerId, body);
  const now = new Date().toISOString();
  const quote: MockQuote = {
    id: crypto.randomUUID(),
    quoteNumber: nextQuoteNumber(),
    requestId,
    customerId,
    projectId,
    status: "DRAFT",
    revision: 1,
    ...offer,
    ...freight,
    sentAt: null,
    sentBy: null,
    respondedAt: null,
    respondedBy: null,
    customerFeedback: null,
    cancellationReason: null,
    convertedOrderId: null,
    convertedAt: null,
    history: [],
    createdAt: now,
    createdBy: WF02_USERS.sales,
    version: 0,
  };
  record(quote, null, "DRAFT", null, WF02_USERS.sales);
  mockQuotes().push(quote);
  return quote;
}

/** `PUT /quotes/{id}` — chỉ nháp; thay toàn bộ dòng và phí. */
export function editQuote(id: string, body: Record<string, unknown>): MockQuote {
  const errors: MockFieldError[] = [];
  const version = readVersion(body, errors);
  const draft = readDraft(body, errors);
  requireNoErrors(errors);
  const quote = find(id);
  requireVersion(quote, version);
  refuseWhilePending(quote);
  if (quote.status !== "DRAFT") transitionRefused(quote, "sửa");
  const projectBefore = quote.projectId;
  bindProject(quote, body);
  const offer = buildOffer(quote.customerId, draft);
  try {
    requireInProject(
      quote.projectId,
      draft.lines.map((line) => line.sku),
    );
  } catch (error: unknown) {
    quote.projectId = projectBefore;
    throw error;
  }
  Object.assign(quote, offer, readQuoteFreight(quote.customerId, body));
  quote.version += 1;
  return quote;
}

/**
 * `POST /quotes/{id}/sending` — DRAFT → SENT (14 §4.1 bước 3); 14 BR-10: có bậc giá thấp hơn giá tham chiếu quá ngưỡng
 * hoặc không có tham chiếu → ở lại DRAFT chờ Quản lý kinh doanh duyệt giá (`submitForPriceReview`).
 */
export function sendQuote(
  id: string,
  body: Record<string, unknown>,
  actor: MockActor = { id: WF02_USERS.sales, name: null },
): MockQuote {
  const errors: MockFieldError[] = [];
  const version = readVersion(body, errors);
  requireNoErrors(errors);
  const quote = find(id);
  requireVersion(quote, version);
  refuseWhilePending(quote);
  requireOwnSkus(
    quote.customerId,
    quote.lines.map((line) => line.sku),
  );
  requireNewWorkFor(quote.customerId);
  // 14 BR-17: SKU còn sản xuất lần đầu phải có dòng phí khuôn
  const missing = [...new Set(quote.lines.map((line) => line.sku))]
    .filter(
      (sku) =>
        !wf02Sku(sku)?.producedBefore &&
        !quote.fees.some((fee) => fee.kind === "PLATE_FEE" && fee.sku === sku),
    )
    .sort();
  if (missing.length > 0)
    conflict(
      "QUOTE_PLATE_FEE_MISSING",
      `Báo giá ${quote.quoteNumber}: ${missing.join(", ")} sản xuất lần đầu nhưng chưa có dòng phí khuôn / bản in: sửa báo giá để thêm.`,
    );
  if (quote.status !== "DRAFT") transitionRefused(quote, "gửi");
  const pendingMergeAsks = mergeAsksWaitingOn(quote.id);
  if (pendingMergeAsks > 0)
    conflict(
      "QUOTE_MERGE_ASK_PENDING",
      `Báo giá ${quote.quoteNumber} đang có yêu cầu gộp của khách chờ xử lý: hãy thêm vào báo giá hoặc từ chối kèm lý do trước khi gửi.`,
      {
        pendingMergeAsks,
        ...(supplementOf(quote.id)
          ? {
              baseQuoteId: supplementOf(quote.id)?.baseQuoteId,
              baseQuoteNumber: findMockQuote(supplementOf(quote.id)?.baseQuoteId ?? "")
                ?.quoteNumber,
            }
          : {}),
      },
    );
  // ADR-0021 (BE `requirePricingReady`, before `requireOfferReady`): a break with no band (no cost, cost expired, below
  // the lowest break) refuses the send, naming each one.
  const check = priceCheckOf(quote);
  // A line not priced yet is read at its own cartons (BE `QuoteFloorCheck`).
  const unbanded = check.lines.flatMap((line) => {
    if (line.tiers.length === 0) {
      const reading = mockBandAt(line.sku, line.cartons);
      return reading.band
        ? []
        : [{ lineNo: line.lineNo, sku: line.sku, cartons: line.cartons, reason: reading.missing }];
    }
    return line.tiers
      .filter((tier) => tier.floorUnitPrice === null)
      .map((tier) => ({
        lineNo: line.lineNo,
        sku: line.sku,
        cartons: tier.minQuantity,
        reason: tier.verdict,
      }));
  });
  if (unbanded.length > 0)
    conflict(
      "QUOTE_PRICING_NOT_READY",
      `Báo giá ${quote.quoteNumber}: ${unbanded.length} bậc giá hoặc phí khuôn chưa có giá để tính; nhờ Kế toán hoặc Điều phối sản xuất nhập giá rồi gửi lại.`,
      { lines: unbanded },
    );
  const unpriced = quote.lines.find((line) => line.tiers.length === 0);
  if (unpriced)
    conflict(
      "QUOTE_NOT_PRICED",
      `Báo giá ${quote.quoteNumber}, dòng ${unpriced.lineNo} chưa có giá: nhập bậc giá trước khi gửi.`,
    );
  const unpricedFee = quote.fees.find((fee) => fee.amount === null);
  if (unpricedFee)
    conflict(
      "QUOTE_NOT_PRICED",
      `Báo giá ${quote.quoteNumber}: ${unpricedFee.kind} của ${unpricedFee.sku ?? ""} chưa có số tiền: nhập số tiền trước khi gửi.`,
    );
  const untaxed = quote.lines.find((line) => line.taxRate === null);
  if (untaxed)
    conflict(
      "QUOTE_TAX_CLASS_MISSING",
      `Báo giá ${quote.quoteNumber}, dòng ${untaxed.lineNo}: sản phẩm của ${untaxed.sku} chưa có nhóm thuế; khai báo nhóm thuế trước khi gửi.`,
    );
  if (Date.parse(quote.validUntil) <= Date.now())
    refuseInvalid(
      `Báo giá ${quote.quoteNumber} có hiệu lực đến ${viDateTime(quote.validUntil)}, đã qua: đặt hạn hiệu lực mới trước khi gửi.`,
    );
  // HOP-DONG-API shipping-fee §3.3 Q5: also before a price review (a quote that could not be sent never reaches it).
  requireFreightSendable(quote);
  if (check.needsApproval) return submitForPriceReview(quote, actor);
  return markSent(quote, actor.id);
}

/** DRAFT → SENT: khách thấy báo giá (gửi thẳng, hoặc ngay khi giá được duyệt — 14 BR-10). */
export function markSent(quote: MockQuote, by: string): MockQuote {
  quote.status = "SENT";
  quote.sentAt = new Date().toISOString();
  quote.sentBy = by;
  quote.revisionCause = null;
  quote.revisionNote = null;
  record(quote, "DRAFT", "SENT", null, by);
  // §1.8: the snapshot of the budget the offer was sent with (append-only).
  recordSentSnapshot(quote, null);
  quote.version += 1;
  return quote;
}

/** BE `lockToAnswer` + `requireAnswerable`: khách trả lời báo giá đã gửi, còn hiệu lực, đúng version. */
function lockToAnswer(id: string, version: number, target: QuoteApiStatus): MockQuote {
  const quote = find(id);
  if (quote.status === "CANCELLED" && quote.sentAt !== null)
    conflict(
      "INVALID_QUOTE_TRANSITION",
      `Báo giá ${quote.quoteNumber} đã bị huỷ: ${quote.cancellationReason ?? ""}`,
    );
  requireVersion(quote, version);
  requireNewWorkFor(quote.customerId);
  if (statusAt(quote) === "EXPIRED")
    conflict(
      "QUOTE_EXPIRED",
      `Báo giá ${quote.quoteNumber} chỉ có hiệu lực đến ${viDateTime(quote.validUntil)} và đã hết hiệu lực.`,
    );
  if (!TRANSITIONS[quote.status].includes(target)) transitionRefused(quote, "trả lời");
  return quote;
}

const customerUserOf = (quote: MockQuote) =>
  quote.customerId === WF02_DEMO_CUSTOMER_ID ? WF02_USERS.demoCustomer : WF02_USERS.tsmCustomer;

/**
 * `POST /quotes/{id}/acceptance` — route của KHÁCH (storefront): SENT → ACCEPTED, mỗi dòng ở số thùng khách chọn (bỏ
 * trống = số đề xuất), đơn giá theo bậc của tổng thùng SKU (14 BR-07). Mock back-office không kiểm vai khách.
 */
export function acceptQuote(id: string, body: Record<string, unknown>): MockQuote {
  const errors: MockFieldError[] = [];
  const version = readVersion(body, errors);
  const asked = new Map<string, number>();
  const raw = body.lines;
  if (Array.isArray(raw))
    raw.forEach((item, i) => {
      const line = asRecord(item);
      const cartons = wholeNumber(line.cartons, 1);
      if (!isUuidText(text(line.lineId)))
        errors.push({ field: `lines[${i}].lineId`, message: "Cần lineId.", code: "NotNull" });
      if (cartons === null)
        errors.push({ field: `lines[${i}].cartons`, message: "Ít nhất 1 thùng.", code: "Min" });
      asked.set(text(line.lineId), cartons ?? 0);
    });
  requireNoErrors(errors);
  const quote = lockToAnswer(id, version, "ACCEPTED");
  if ([...asked.keys()].some((lineId) => !quote.lines.some((line) => line.id === lineId)))
    refuseInvalid(`Có dòng không thuộc báo giá ${quote.quoteNumber}.`);
  const chosen = quote.lines.map((line) => ({
    ...line,
    cartons: asked.get(line.id) ?? line.cartons,
  }));
  const prices = chosen.map((line) => {
    const cartons = cartonsOfSku(chosen, line.sku);
    const moq = moqOf(line);
    if (moq === null) conflict("QUOTE_NOT_PRICED", `Dòng ${line.lineNo} chưa có giá.`);
    if (cartons < moq) belowMoq(line.lineNo, line.sku, cartons, moq);
    return priceFor(line, cartons);
  });
  quote.lines.forEach((line, i) => {
    line.acceptedCartons = chosen[i]?.cartons ?? line.cartons;
    line.acceptedUnitPrice = prices[i] ?? null;
  });
  quote.status = "ACCEPTED";
  quote.respondedAt = new Date().toISOString();
  quote.respondedBy = customerUserOf(quote);
  record(quote, "SENT", "ACCEPTED", null, quote.respondedBy);
  quote.version += 1;
  return quote;
}

/** `POST /quotes/{id}/change-request` — route của KHÁCH: SENT → CHANGES_REQUESTED kèm điều cần sửa. */
export function requestQuoteChanges(id: string, body: Record<string, unknown>): MockQuote {
  const errors: MockFieldError[] = [];
  const version = readVersion(body, errors);
  const feedback = text(body.feedback);
  if (!feedback || feedback.length > 2000)
    errors.push({ field: "feedback", message: "Cần nội dung (tối đa 2000 ký tự).", code: "Size" });
  requireNoErrors(errors);
  const quote = lockToAnswer(id, version, "CHANGES_REQUESTED");
  quote.status = "CHANGES_REQUESTED";
  quote.respondedAt = new Date().toISOString();
  quote.respondedBy = customerUserOf(quote);
  quote.customerFeedback = feedback;
  record(quote, "SENT", "CHANGES_REQUESTED", feedback, quote.respondedBy);
  quote.version += 1;
  return quote;
}

/** `POST /quotes/{id}/revision` — CHANGES_REQUESTED → DRAFT, bản sửa + 1, xoá phần khách đã trả lời. */
export function reviseQuote(id: string, body: Record<string, unknown>): MockQuote {
  const errors: MockFieldError[] = [];
  const version = readVersion(body, errors);
  requireNoErrors(errors);
  const quote = find(id);
  requireVersion(quote, version);
  if (quote.status !== "CHANGES_REQUESTED") transitionRefused(quote, "mở bản sửa mới");
  quote.status = "DRAFT";
  quote.revision += 1;
  quote.respondedAt = null;
  quote.respondedBy = null;
  quote.customerFeedback = null;
  quote.revisionCause = "CUSTOMER_CHANGES";
  quote.revisionNote = null;
  quote.lines.forEach((line) => {
    line.acceptedCartons = null;
    line.acceptedUnitPrice = null;
  });
  record(quote, "CHANGES_REQUESTED", "DRAFT", null, WF02_USERS.sales);
  quote.version += 1;
  return quote;
}

/**
 * `POST /quotes/{id}/withdrawal` {version, reason} (flow audit 2026-12-03 §3.3, BE `Quote.withdraw`): Sale thu hồi báo
 * giá đã gửi, còn hạn, về nháp bản mới; lý do bắt buộc (1–500 ký tự), khách đọc được.
 */
export function withdrawQuote(id: string, body: Record<string, unknown>): MockQuote {
  const errors: MockFieldError[] = [];
  const version = readVersion(body, errors);
  const reason = text(body.reason);
  if (!reason || reason.length > 500)
    errors.push({ field: "reason", message: "Cần lý do (tối đa 500 ký tự).", code: "Size" });
  requireNoErrors(errors);
  const quote = find(id);
  requireVersion(quote, version);
  if (statusAt(quote) === "EXPIRED")
    conflict("QUOTE_EXPIRED", `Báo giá ${quote.quoteNumber} đã hết hạn.`);
  if (quote.status !== "SENT") transitionRefused(quote, "thu hồi");
  quote.status = "DRAFT";
  quote.revision += 1;
  quote.revisionCause = "SALES_WITHDRAWN";
  quote.revisionNote = reason;
  record(quote, "SENT", "DRAFT", reason, WF02_USERS.sales);
  quote.version += 1;
  return quote;
}

/**
 * BE `QuoteService.cancel`: báo giá đã chấp nhận chỉ huỷ được khi là báo giá cũ (QD-16, không bao giờ tạo đơn được),
 * khách không còn ACTIVE (LC-2; không tìm thấy khách cũng tính là không ACTIVE), hoặc có SKU không còn bán được (BE-14;
 * SKU không có trong danh mục thì không tính).
 */
function acceptedCancellable(quote: MockQuote): boolean {
  if (quote.legacy) return true;
  if (findMockCustomer(quote.customerId)?.status !== "ACTIVE") return true;
  return quote.lines.some((line) => {
    const sku = wf02Sku(line.sku);
    return !!sku && sku.status !== "ACTIVE";
  });
}

/**
 * `POST /quotes/{id}/cancellation` — nháp, hoặc báo giá đã chấp nhận theo `acceptedCancellable` (quyết định 2026-10-17,
 * LC-2, QD-16).
 */
export function cancelQuote(id: string, body: Record<string, unknown>): MockQuote {
  const errors: MockFieldError[] = [];
  const version = readVersion(body, errors);
  const reason = text(body.reason);
  if (!reason || reason.length > 500)
    errors.push({ field: "reason", message: "Cần lý do (tối đa 500 ký tự).", code: "Size" });
  requireNoErrors(errors);
  const quote = find(id);
  requireVersion(quote, version);
  if (quote.status === "ACCEPTED" && !acceptedCancellable(quote))
    conflict(
      "INVALID_QUOTE_TRANSITION",
      `Báo giá ${quote.quoteNumber} đã được chấp nhận, khách vẫn đang hoạt động và mọi SKU vẫn còn bán: hãy tạo đơn từ báo giá thay vì huỷ.`,
    );
  if (!TRANSITIONS[quote.status].includes("CANCELLED")) transitionRefused(quote, "huỷ");
  // 14 BR-10: huỷ lúc đang chờ duyệt giá → lần gửi duyệt rút lại với lý do huỷ
  if (quote.priceReviewPending)
    decide(quote, pendingReview(quote), "WITHDRAWN", { id: WF02_USERS.sales, name: null }, reason);
  const from = quote.status;
  quote.status = "CANCELLED";
  quote.cancellationReason = reason;
  record(quote, from, "CANCELLED", reason, WF02_USERS.sales);
  quote.version += 1;
  return quote;
}

/**
 * `POST /quotes/{id}/conversion` — ACCEPTED → CONVERTED + đơn NHÁP ở số thùng và đơn giá khách đã chấp nhận (14 §4.2
 * bước 7). Báo giá đã chuyển: trả lại như cũ, không lập đơn thứ hai (BE trả lời lần gọi lại, không làm lại).
 * VC-8 (HOP-DONG-API shipping-fee §1.7, Q7): báo giá có địa chỉ giao → đơn tới đó, không đổi ở đây; báo giá cũ phải
 * chọn một địa chỉ (không còn địa chỉ mặc định). Đơn mock ghi đúng địa chỉ đó (`conversionAddress`).
 */
export function convertQuote(id: string, body: Record<string, unknown>): MockQuote {
  const errors: MockFieldError[] = [];
  const version = readVersion(body, errors);
  requireNoErrors(errors);
  const quote = find(id);
  if (quote.status === "CONVERTED") return quote;
  requireVersion(quote, version);
  if (quote.status !== "ACCEPTED")
    conflict(
      "INVALID_QUOTE_TRANSITION",
      `Báo giá ${quote.quoteNumber} đang ở trạng thái ${quote.status}: chỉ báo giá đã được chấp nhận mới tạo được đơn.`,
    );
  // BE `QuoteService.requireCustomerSkus`: báo giá cũ trước 4B-2 không bao giờ tạo đơn được (QD-16).
  if (quote.legacy)
    conflict(
      "QUOTE_LINES_LEGACY",
      `Báo giá ${quote.quoteNumber} được lập theo phôi và thiết kế trước khi có SKU riêng của khách: sửa bản nháp sang SKU riêng của khách, hoặc lập báo giá mới.`,
    );
  requireOwnSkus(
    quote.customerId,
    quote.lines.map((line) => line.sku),
  );
  requireConversionAddress(quote, body);
  const order = placeQuotedOrder({
    shippingAddress: conversionAddress(quote, body),
    requestId: `quote-conversion:${quote.id}`,
    customerId: quote.customerId,
    quoteNumber: quote.quoteNumber,
    quoteId: quote.id,
    lines: quote.lines.map((line) => {
      const cartons = line.acceptedCartons ?? line.cartons;
      return {
        sku: line.sku,
        cartons,
        unitsPerCarton: line.unitsPerCarton,
        quantity: cartons * line.unitsPerCarton,
        unitPrice: line.acceptedUnitPrice ?? 0,
        taxRate: line.taxRate,
        requestedDeliveryDate: quote.requestedDeliveryDate,
      };
    }),
    fees: quote.fees.map((fee) => ({
      kind: fee.kind,
      sku: fee.sku,
      amount: fee.amount ?? 0,
      taxRate: fee.taxRate,
      ...(fee.kind === "CARTON_SURCHARGE"
        ? {
            cartonSurchargePerCarton: fee.cartonSurchargePerCarton ?? null,
            cartonSurchargeReason: fee.reason ?? null,
            cartons: fee.cartons ?? null,
          }
        : {}),
    })),
  });
  quote.status = "CONVERTED";
  quote.convertedOrderId = order.orderId;
  quote.convertedAt = new Date().toISOString();
  record(quote, "ACCEPTED", "CONVERTED", order.orderNumber, WF02_USERS.sales);
  quote.version += 1;
  return quote;
}

/** Kiểm dùng chung cho các bước duyệt giá (`mock-quote-price-actions.ts`), cùng thứ tự như các bước ở trên. */
export const quoteGuards = { find, requireVersion, readVersion, requireNoErrors };
