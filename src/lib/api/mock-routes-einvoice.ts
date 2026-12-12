/**
 * Mock route hoá đơn điện tử — khớp BE `EInvoiceController` / `EInvoiceSettingsController` (docs 21):
 *   GET  /einvoices?status&type&orderId&customerId&issuedFrom&issuedTo&dueBefore&page&size
 *   GET  /einvoices/{id} · /provider-calls · /files/{kind} · /corrections · /error-notices · /agreement
 *   POST /einvoices · /{id}/buyer-refresh · /void · /reopening · /issuance · /resubmission · /reconciliation
 *        · /withdrawal
 *   PUT  /einvoices/{id} · /{id}/agreement
 *   POST /einvoices/{id}/adjustments · /replacements · /error-notices · /error-notices/{nid}/sending
 *   GET  /einvoices/register?from&to · /register/export
 *   GET|PUT /einvoice-settings · GET /providers · PUT /providers/{p}/account|series · POST /activation
 * Phát hành là bất đồng bộ: `issuance` trả SUBMITTING; lần đọc sau ≥ 2 giây (hoặc `reconciliation`) ra ISSUED.
 * WF-05: `GET /{id}/signature`, `POST /signature-checks` (BO-09); `POST /{id}/portal-result`,
 * `/{id}/external-reductions`, `/{id}/delivery-failure-reduction` (Q-8, BE-11); `issuance` nhận
 * `acknowledgedWarnings` / `lateReason`, `withdrawal` nhận `supportReference`, `void` nhận `reasonCode`.
 */

import {
  EINVOICE_ISSUED_VIA_PORTAL,
  EINVOICE_LATE_WARNING,
  EINVOICE_PERMISSIONS,
  EINVOICE_RESEND_EMAIL_PERMISSION,
  EINVOICE_SETTINGS_PERMISSIONS,
  EINVOICE_TIMING,
  UNSENDABLE_REVERSAL_REASON_CODE,
} from "@/constants/einvoice";

import { registerMockRoute } from "./mock-adapter";
import {
  MOCK_SELLER,
  MOCK_TEMPLATE,
  lineAmount,
  lineTax,
  mockEInvoiceSettings,
  mockEInvoices,
  mockErrorNotices,
  nextEInvoiceId,
  nextInvoiceNumber,
  nextNoticeId,
  setMockEInvoiceSettings,
} from "./mock-einvoice-store";
import { can } from "./mock-routes-payment";
import {
  bodyOf,
  fail,
  ok,
  optimisticLock,
  pageOf,
  pathParams,
  queryOf,
  text,
} from "./mock-route-utils";

import type { AxiosRequestConfig } from "axios";
import type { PermissionCode } from "@/lib/auth/me-permissions";
import type { MockEInvoice } from "./mock-einvoice-store";

const P = EINVOICE_PERMISSIONS;
const forbidden = () => fail(403, "FORBIDDEN", "Forbidden");
const notFound = () => fail(404, "EINVOICE_NOT_FOUND", "E-invoice not found");
const transition = () => fail(409, "EINVOICE_INVALID_TRANSITION", "The status does not allow this");
const SUBMIT_MS = 2_000;
const nowIso = () => new Date().toISOString();

const byId = (id: string) => mockEInvoices().find((i) => i.id === id);

/** Phát hành mock: đã gửi đủ lâu → ISSUED, có số và tệp (docs 21 §4.2 bước 6). */
function settle(invoice: MockEInvoice, force = false) {
  if (invoice.status !== "SUBMITTING" || invoice.warnings.includes("UNKNOWN_TO_PROVIDER")) return;
  const sent = Date.parse(invoice.submittedAt ?? nowIso());
  if (!force && Date.now() - sent < SUBMIT_MS) return;
  invoice.status = "ISSUED";
  invoice.invoiceNumber = nextInvoiceNumber();
  invoice.symbol = mockEInvoiceSettings().series[0]?.symbol ?? null;
  invoice.issuedAt = nowIso();
  invoice.version += 1;
  if (invoice.type === "REPLACEMENT" && invoice.originalEInvoiceId) {
    const original = byId(invoice.originalEInvoiceId);
    if (original) original.status = "REPLACED";
  }
  if (invoice.type === "ADJUSTMENT" && invoice.originalEInvoiceId) {
    const original = byId(invoice.originalEInvoiceId);
    if (original) original.adjusted = true;
  }
}

const overdue = (i: MockEInvoice) =>
  (i.status === "DRAFT" || i.status === "SUBMITTING" || i.status === "REJECTED") &&
  Date.parse(i.issueDueAt) < Date.now();

const totals = (i: MockEInvoice) => {
  const subtotal = i.lines.reduce((sum, line) => sum + lineAmount(line), 0);
  const taxTotal = i.lines.reduce((sum, line) => sum + lineTax(line), 0);
  return { subtotal, taxTotal, grandTotal: subtotal + taxTotal };
};

function listItem(i: MockEInvoice) {
  return {
    id: i.id,
    code: i.code,
    type: i.type,
    status: i.status,
    adjusted: i.adjusted,
    orderId: i.orderId,
    orderNumber: i.orderNumber,
    shipmentId: i.shipmentId,
    shipmentCode: i.shipmentCode,
    customerId: i.customerId,
    buyerName: i.buyer.name,
    buyerTaxCode: i.buyer.taxCode,
    issueDate: i.issueDate,
    issueDueAt: i.issueDueAt,
    overdue: overdue(i),
    templateCode: i.invoiceNumber ? MOCK_TEMPLATE : null,
    symbol: i.symbol,
    invoiceNumber: i.invoiceNumber,
    ...totals(i),
    warnings: i.warnings,
    rejectionCode: i.rejectionCode,
    issuedAt: i.issuedAt,
    reversedAt: i.reversedAt ?? null,
    correctionBasis: i.correctionBasis,
    // Hợp đồng P6: chiều của điều chỉnh — mock suy từ dấu tổng (dòng tăng số dương, dòng giảm số âm)
    direction:
      i.type === "ADJUSTMENT" ? (totals(i).grandTotal < 0 ? "DECREASE" : "INCREASE") : null,
    deliveredOn: i.deliveredOn ?? null,
  };
}

function originalRef(originalId: string | null) {
  const original = originalId ? byId(originalId) : undefined;
  if (!original?.symbol || original.invoiceNumber == null) return {};
  return {
    originalEInvoiceSymbol: original.symbol,
    originalEInvoiceNumber: original.invoiceNumber,
  };
}

function detail(i: MockEInvoice) {
  const earlier = mockEInvoices().find(
    (o) =>
      o.id !== i.id && o.status === "DRAFT" && i.status === "DRAFT" && o.issueDate < i.issueDate,
  );
  const byRate = new Map<number, { amount: number; taxAmount: number }>();
  for (const line of i.lines) {
    const row = byRate.get(line.taxRate) ?? { amount: 0, taxAmount: 0 };
    row.amount += lineAmount(line);
    row.taxAmount += lineTax(line);
    byRate.set(line.taxRate, row);
  }
  return {
    ...listItem(i),
    contractNumber: i.contractNumber,
    originalEInvoiceId: i.originalEInvoiceId,
    // #286: ký hiệu + số của hoá đơn gốc kèm id (BE bỏ khi null — gốc chưa có số)
    ...originalRef(i.originalEInvoiceId),
    provider: mockEInvoiceSettings().provider,
    seller: MOCK_SELLER,
    buyer: i.buyer,
    currency: "VND",
    paymentMethod: "BANK_TRANSFER",
    lines: i.lines.map((line) => ({ ...line, amount: lineAmount(line), taxAmount: lineTax(line) })),
    totalsByRate: [...byRate].map(([taxRate, row]) => ({ taxRate, ...row })),
    warnings: earlier ? [...i.warnings, "EARLIER_INVOICE_PENDING"] : i.warnings,
    rejectionMessage: i.rejectionMessage,
    submittedAt: i.submittedAt,
    voidedAt: i.voidedAt,
    voidReason: i.voidReason,
    hasFiles: i.status === "ISSUED" || i.status === "REPLACED",
    version: i.version,
    correctionBasis: i.correctionBasis,
    correctionReason: i.correctionReason,
    agreementRequired: i.correctionBasis === "ERROR" && i.status === "DRAFT",
    agreement: i.agreement,
    returnRequestId: i.returnRequestId,
    earlierPendingInvoice: earlier?.code ?? null,
    deliveryFailedAt: i.deliveryFailedAt,
    errorNoticeSupported: mockEInvoiceSettings().provider === "SANDBOX",
    issuedVia: i.issuedVia ?? (i.issuedAt ? "PROVIDER" : null),
    ...withdrawability(i),
    ...externalReductions(i),
    deliveryFailureReductionAllowed: deliveryFailureReductionAllowed(i),
    watchUntil: i.watchUntil ?? null,
    watchFoundAt: i.watchFoundAt ?? null,
  };
}

/**
 * Audit r2 H-2 — như BE `WithdrawalRule.decide` trên câu trả lời gần nhất của NCC: mock coi NCC trả NOT_FOUND, trừ hoá
 * đơn mock đánh `providerHeld` (PROVIDER_HOLDS). Vừa gửi (< `withdraw-after`) → TOO_RECENT kèm mốc.
 */
function withdrawability(i: MockEInvoice) {
  const blocked = (by: string, from: string | null = null) => ({
    withdrawable: false,
    withdrawalBlockedBy: by,
    withdrawableFrom: from,
    withdrawalEvidenceRequired: false,
  });
  if (i.status !== "SUBMITTING") return blocked("NOT_AT_PROVIDER");
  if (i.providerHeld) return blocked("PROVIDER_HOLDS");
  const from = Date.parse(i.submittedAt ?? nowIso()) + EINVOICE_TIMING.withdrawAfterMs;
  if (Date.now() < from) return blocked("TOO_RECENT", new Date(from).toISOString());
  return {
    withdrawable: true,
    withdrawalBlockedBy: null,
    withdrawableFrom: null,
    withdrawalEvidenceRequired: false,
  };
}

/**
 * fe#264 / be#423 — như cờ BE `deliveryFailureReductionAllowed` (cùng luật `reduceForFailedDelivery`): hoá đơn gốc đã
 * phát hành, chưa bị giảm toàn bộ, lần giao đang thất bại (mock giữ dấu ở `deliveryFailedAt`), chưa có bản giảm giao
 * thất bại còn sống.
 */
function deliveryFailureReductionAllowed(i: MockEInvoice): boolean {
  if (i.status !== "ISSUED" || i.type !== "ORIGINAL" || i.reversedAt || !i.deliveryFailedAt)
    return false;
  return !mockEInvoices().some(
    (o) =>
      o.originalEInvoiceId === i.id &&
      o.correctionBasis === "DELIVERY_FAILED" &&
      o.status !== "VOIDED_DRAFT",
  );
}

/**
 * Audit r2 M-10 — như BE `EInvoicePortalReductions.applicability`: hoá đơn đã phát hành của một lần giao (không phải
 * điều chỉnh), chưa có bản giảm giao thất bại còn sống; DELIVERY_FAILED khi bản giảm không gửi được đã bị huỷ (hoá đơn
 * gốc vẫn `reversedAt`) hoặc hoá đơn thay thế còn hiệu lực mà lần giao đã thất bại; RETURN khi hoá đơn thay thế còn hiệu
 * lực có yêu cầu trả hàng chờ giảm; ERROR (audit r3 EINV-2) khi hoá đơn gốc còn hiệu lực của NCC không điều chỉnh được có
 * điều chỉnh sai sót đã huỷ — chỉ giảm, có văn bản thoả thuận, chưa được ghi (`errorRecordable`).
 */
function externalReductions(i: MockEInvoice) {
  const none = {
    externalReductionAllowed: false,
    externalReductionBases: [] as string[],
    externalReductionReturns: [] as { returnRequestId: string; rmaNumber: string }[],
    externalReductionErrors: [] as ReturnType<typeof errorOption>[],
  };
  if (i.status !== "ISSUED" || i.type === "ADJUSTMENT") return none;
  const corrections = mockEInvoices().filter((o) => o.originalEInvoiceId === i.id);
  const liveReduction = corrections.some(
    (o) => o.correctionBasis === "DELIVERY_FAILED" && o.status !== "VOIDED_DRAFT",
  );
  if (liveReduction) return none;
  // CF-4 / CF-10: hoá đơn phần còn lại của đơn (không thuộc lần giao nào) — chỉ DELIVERY_FAILED, chỉ phí vận chuyển
  // đã miễn; BE tính số tiền nên không nhận returnRequestId / voidedAdjustmentId
  if (!i.shipmentId) {
    const offered = !i.reversedAt && (i.waivedShippingShare ?? 0) > 0;
    return offered
      ? { ...none, externalReductionAllowed: true, externalReductionBases: ["DELIVERY_FAILED"] }
      : none;
  }
  const replacementInForce = i.type === "REPLACEMENT" && !i.reversedAt;
  const unsendableVoided =
    !!i.reversedAt && corrections.some((o) => o.voidReasonCode === UNSENDABLE_REVERSAL_REASON_CODE);
  const deliveryFailed = unsendableVoided || (replacementInForce && !!i.deliveryFailedAt);
  const returns = replacementInForce
    ? (i.pendingReturns ?? []).filter(
        (pending) =>
          !mockEInvoices().some(
            (o) => o.type === "ADJUSTMENT" && o.returnRequestId === pending.returnRequestId,
          ),
      )
    : [];
  const errors = errorRecordable(i).map(errorOption);
  return {
    externalReductionAllowed: deliveryFailed || returns.length > 0 || errors.length > 0,
    externalReductionBases: [
      ...(deliveryFailed ? ["DELIVERY_FAILED"] : []),
      ...(returns.length > 0 ? ["RETURN"] : []),
      ...(errors.length > 0 ? ["ERROR"] : []),
    ],
    externalReductionReturns: returns,
    externalReductionErrors: errors,
  };
}

/** BE `recordRest`: chỉ dòng phí vận chuyển, đúng phần đã miễn (`waivedShippingShare`), không đụng phí khuôn. */
function restShippingReduction(original: MockEInvoice): MockEInvoice["lines"] {
  const line = original.lines.find((candidate) => candidate.feeKind === "SHIPPING_FEE");
  return line ? [{ ...line, quantity: -1, unitPrice: original.waivedShippingShare ?? 0 }] : [];
}

const draftTotal = (draft: MockEInvoice) =>
  draft.lines.reduce((sum, line) => sum + lineAmount(line) + lineTax(line), 0);

/**
 * Như BE `EInvoicePortalReductions.errorRecordable`: điều chỉnh sai sót đã huỷ của hoá đơn GỐC còn hiệu lực mà NCC không
 * điều chỉnh được nữa (`providerCannotCorrect`), có văn bản thoả thuận, chỉ giảm (`EInvoice.reducesOnly`: không dòng nào
 * tăng, tổng âm), chưa được ghi từ cổng.
 */
function errorRecordable(i: MockEInvoice): MockEInvoice[] {
  if (i.type !== "ORIGINAL" || i.reversedAt || !i.providerCannotCorrect) return [];
  return mockEInvoices().filter(
    (o) =>
      o.originalEInvoiceId === i.id &&
      o.type === "ADJUSTMENT" &&
      o.correctionBasis === "ERROR" &&
      o.status === "VOIDED_DRAFT" &&
      o.agreement !== null &&
      o.lines.every((line) => lineAmount(line) <= 0 && lineTax(line) <= 0) &&
      draftTotal(o) < 0 &&
      !mockEInvoices().some((r) => r.voidedAdjustmentId === o.id),
  );
}

/** BE `EInvoiceResponse.ExternalReductionError`: `grandTotal` âm. */
function errorOption(draft: MockEInvoice) {
  return {
    voidedAdjustmentId: draft.id,
    code: draft.code,
    reason: draft.correctionReason,
    grandTotal: draftTotal(draft),
  };
}

/**
 * BE `recordError`: số hàng bản sai sót giảm phải còn trên hoá đơn gốc (dòng gốc trừ các điều chỉnh đã phát hành) — không cắt
 * bớt cho vừa, từ chối.
 */
function holdsWhatErrorTakesOff(original: MockEInvoice, draft: MockEInvoice): boolean {
  const issued = mockEInvoices().filter(
    (o) => o.originalEInvoiceId === original.id && o.type === "ADJUSTMENT" && o.status === "ISSUED",
  );
  return draft.lines.every((line) => {
    const held = original.lines
      .filter((own) => own.id === line.id)
      .reduce((sum, own) => sum + own.quantity, 0);
    const taken = issued
      .flatMap((o) => o.lines)
      .filter((own) => own.id === line.id)
      .reduce((sum, own) => sum - own.quantity, 0);
    return line.quantity >= 0 || -line.quantity <= held - taken;
  });
}

function list(config: AxiosRequestConfig) {
  const q = queryOf(config);
  const due = q.get("dueBefore");
  const rows = mockEInvoices()
    .map((i) => (settle(i), i))
    .filter(
      (i) =>
        (!q.get("status") || i.status === q.get("status")) &&
        (!q.get("type") || i.type === q.get("type")) &&
        (!q.get("orderId") || i.orderId === q.get("orderId")) &&
        (!q.get("customerId") || i.customerId === q.get("customerId")) &&
        (!q.get("issuedFrom") || i.issueDate >= (q.get("issuedFrom") ?? "")) &&
        (!q.get("issuedTo") || i.issueDate <= (q.get("issuedTo") ?? "")) &&
        (!q.get("warning") || i.warnings.includes(q.get("warning") ?? "")) &&
        (!due || (!i.issuedAt && i.status !== "VOIDED_DRAFT" && i.issueDueAt < due)),
    )
    // Còn phải phát hành trước, hạn gần nhất trước (BE EInvoiceQueries)
    .sort(
      (a, b) =>
        Number(!!a.issuedAt) - Number(!!b.issuedAt) || a.issueDueAt.localeCompare(b.issueDueAt),
    );
  const page = Number(q.get("page") ?? 0);
  const size = Number(q.get("size") ?? 15);
  return pageOf(rows.map(listItem), page, size);
}

type Handler = (invoice: MockEInvoice, body: Record<string, unknown>) => ReturnType<typeof ok>;

/** Thao tác có khoá lạc quan: `version` phải trùng (BE 409 OPTIMISTIC_LOCK). */
function versioned(permission: string, handler: Handler) {
  return async (config: AxiosRequestConfig) => {
    if (!(await can(permission as PermissionCode))) return forbidden();
    const invoice = byId(pathParams(config).id ?? "");
    if (!invoice) return notFound();
    const body = bodyOf(config);
    if (body.version !== undefined && Number(body.version) !== invoice.version)
      return optimisticLock();
    return handler(invoice, body);
  };
}

const touch = (invoice: MockEInvoice) => {
  invoice.version += 1;
  return ok(detail(invoice));
};

export function registerEInvoiceMockRoutes(): void {
  registerMockRoute("GET", "/einvoices", async (config) =>
    (await can(P.read)) ? ok(list(config)) : forbidden(),
  );
  registerMockRoute("GET", "/einvoices/register", async (config) => {
    if (!(await can(P.read))) return forbidden();
    const q = queryOf(config);
    const rows = mockEInvoices().filter(
      (i) =>
        i.invoiceNumber !== null &&
        i.issueDate >= (q.get("from") ?? "") &&
        i.issueDate <= (q.get("to") ?? "9999"),
    );
    return ok(
      rows.map((i) => ({
        ...listItem(i),
        templateCode: MOCK_TEMPLATE,
        buyerAddress: i.buyer.address,
        originalReference: i.originalEInvoiceId,
        totalsByRate: detail(i).totalsByRate,
      })),
    );
  });
  registerMockRoute("GET", "/einvoices/register/export", async () =>
    (await can(P.export))
      ? { status: 200, data: new Blob(["﻿Ký hiệu,Số\n"]), headers: {} }
      : forbidden(),
  );
  registerMockRoute("GET", "/einvoices/:id", async (config) => {
    if (!(await can(P.read))) return forbidden();
    const invoice = byId(pathParams(config).id ?? "");
    if (!invoice) return notFound();
    settle(invoice);
    return ok(detail(invoice));
  });
  registerMockRoute("GET", "/einvoices/:id/provider-calls", async (config) => {
    const invoice = byId(pathParams(config).id ?? "");
    if (!invoice) return notFound();
    const calls = invoice.submittedAt
      ? [
          {
            provider: "SANDBOX",
            transactionId: `TX-${invoice.code}`,
            operation: "SUBMIT",
            outcome: invoice.status === "REJECTED" ? "REJECTED" : "ACCEPTED",
            httpStatus: 200,
            calledAt: invoice.submittedAt,
            durationMs: 420,
            providerReference: `create/TRK-${invoice.code}`,
          },
        ]
      : [];
    return ok(calls);
  });
  registerMockRoute("GET", "/einvoices/:id/files/:kind", async (config) => {
    const invoice = byId(pathParams(config).id ?? "");
    if (!invoice) return notFound();
    if (!invoice.issuedAt)
      return fail(409, "EINVOICE_NOT_ISSUED", "The e-invoice is not issued yet");
    return ok({
      url: `https://files.example/${invoice.code}.${(pathParams(config).kind ?? "pdf").toLowerCase()}`,
      expiresAt: new Date(Date.now() + 300_000).toISOString(),
    });
  });
  registerMockRoute("GET", "/einvoices/:id/corrections", async (config) => {
    const id = pathParams(config).id ?? "";
    return ok(
      mockEInvoices()
        .filter((i) => i.originalEInvoiceId === id)
        .map(listItem),
    );
  });
  registerMockRoute("POST", "/einvoices", async (config) => {
    if (!(await can(P.create))) return forbidden();
    const body = bodyOf(config);
    const existing = mockEInvoices().find(
      (i) =>
        i.orderId === text(body.orderId) &&
        i.shipmentId === (text(body.shipmentId) || null) &&
        i.status !== "VOIDED_DRAFT",
    );
    if (existing) return ok(detail(existing));
    return fail(
      409,
      "EINVOICE_NOT_INVOICEABLE",
      "This shipment cannot be invoiced: it is not delivered",
    );
  });
  registerMockRoute(
    "PUT",
    "/einvoices/:id",
    versioned(P.update, (i, body) => {
      if (i.status !== "DRAFT")
        return fail(409, "EINVOICE_NOT_DRAFT", "Only a draft e-invoice can be changed");
      i.buyer = {
        name: text(body.buyerName) || i.buyer.name,
        taxCode: text(body.buyerTaxCode) || i.buyer.taxCode,
        address: text(body.buyerAddress) || i.buyer.address,
        email: text(body.buyerEmail) || i.buyer.email,
      };
      if (i.buyer.taxCode) i.warnings = i.warnings.filter((w) => w !== "BUYER_PROFILE_INCOMPLETE");
      return touch(i);
    }),
  );
  registerMockRoute(
    "POST",
    "/einvoices/:id/buyer-refresh",
    versioned(P.update, (i) =>
      i.status === "DRAFT" ? touch(i) : fail(409, "EINVOICE_NOT_DRAFT", "Only a draft"),
    ),
  );
  registerMockRoute(
    "POST",
    "/einvoices/:id/void",
    versioned(P.update, (i, body) => {
      if (i.status !== "DRAFT") return transition();
      if (!text(body.reason))
        return fail(400, "VALIDATION_FAILED", "reason", [{ field: "reason", message: "required" }]);
      const unsendable = text(body.reasonCode) === UNSENDABLE_REVERSAL_REASON_CODE;
      // BE `voidDraft`: bản giảm hệ thống lập chỉ huỷ với mã UNSENDABLE_REVERSAL (WF-05 Q-8, F-14)
      if (i.correctionBasis === "DELIVERY_FAILED" && !unsendable)
        return fail(409, "EINVOICE_CORRECTION_NOT_APPLICABLE", "Issued, not voided");
      if (unsendable && i.correctionBasis !== "DELIVERY_FAILED")
        return fail(409, "EINVOICE_CORRECTION_NOT_APPLICABLE", "Not a reversal");
      Object.assign(i, {
        status: "VOIDED_DRAFT",
        voidReason: text(body.reason),
        voidReasonCode: unsendable ? UNSENDABLE_REVERSAL_REASON_CODE : null,
        voidedAt: nowIso(),
      });
      return touch(i);
    }),
  );
  registerMockRoute(
    "POST",
    "/einvoices/:id/reopening",
    versioned(P.update, (i) => {
      if (i.status !== "REJECTED") return transition();
      Object.assign(i, { status: "DRAFT", rejectionCode: null, rejectionMessage: null });
      return touch(i);
    }),
  );
  registerMockRoute(
    "POST",
    "/einvoices/:id/issuance",
    versioned(P.approve, (i, body) => {
      if (i.status !== "DRAFT") return transition();
      // docs 21 BR-06: bên mua đủ tên, mã số thuế, địa chỉ
      if (!i.buyer.name || !i.buyer.taxCode || !i.buyer.address)
        return fail(409, "EINVOICE_BUYER_PROFILE_INCOMPLETE", "Buyer profile incomplete");
      if (i.correctionBasis === "ERROR" && !i.agreement)
        return fail(409, "EINVOICE_AGREEMENT_REQUIRED", "Agreement required");
      // WF-05 F-16: cảnh báo chưa được xác nhận → 409 kèm danh sách
      const acknowledged = Array.isArray(body.acknowledgedWarnings)
        ? body.acknowledgedWarnings.map(String)
        : [];
      const unseen = i.warnings.filter((w) => !acknowledged.includes(w));
      if (unseen.length > 0)
        return fail(409, "EINVOICE_DRAFT_OUT_OF_DATE", "New warnings", [], { warnings: unseen });
      // WF-05 Q-10: nháp có ngày giao trước hôm nay → bắt buộc lý do, hoá đơn mang ngày hôm nay + ISSUED_LATE
      const today = nowIso().slice(0, 10);
      const delivered = i.deliveredOn ?? (i.type === "ORIGINAL" ? i.issueDate : null);
      const late = delivered !== null && delivered < today;
      if (late && !text(body.lateReason))
        return fail(400, "EINVOICE_LATE_ISSUE_REASON_REQUIRED", "Late reason required");
      Object.assign(i, {
        status: "SUBMITTING",
        submittedAt: nowIso(),
        deliveredOn: delivered,
        issueDate: today,
        warnings: late ? [...i.warnings, EINVOICE_LATE_WARNING] : i.warnings,
      });
      return touch(i);
    }),
  );
  registerMockRoute(
    "POST",
    "/einvoices/:id/resubmission",
    versioned(P.approve, (i) => {
      if (i.status !== "SUBMITTING" || !i.warnings.includes("UNKNOWN_TO_PROVIDER"))
        return fail(409, "EINVOICE_RESUBMISSION_REFUSED", "Refused");
      i.warnings = i.warnings.filter((w) => w !== "UNKNOWN_TO_PROVIDER");
      i.submittedAt = nowIso();
      return touch(i);
    }),
  );
  registerMockRoute(
    "POST",
    "/einvoices/:id/withdrawal",
    versioned(P.approve, (i, body) => {
      if (i.status !== "SUBMITTING") return transition();
      if (!text(body.reason))
        return fail(400, "VALIDATION_FAILED", "reason", [{ field: "reason", message: "required" }]);
      // BE HĐ-1 / audit r2 H-2: cùng luật cờ `withdrawable` trên chi tiết (`withdrawability`)
      const rule = withdrawability(i);
      if (!rule.withdrawable)
        return fail(409, "EINVOICE_WITHDRAWAL_REFUSED", "Not withdrawable now", undefined, {
          withdrawableFrom: rule.withdrawableFrom,
          providerState: i.providerHeld ? "PENDING" : null,
        });
      Object.assign(i, {
        status: "REJECTED",
        rejectionCode: "WITHDRAWN_NO_PROVIDER_RECORD",
        rejectionMessage: text(body.reason),
        warnings: i.warnings.filter((w) => w !== "UNKNOWN_TO_PROVIDER"),
        // Audit r3 EINV-3: BE tra lại giao dịch vừa buông mỗi ngày trong 30 ngày
        watchUntil: new Date(Date.now() + EINVOICE_TIMING.watchMs).toISOString(),
      });
      return touch(i);
    }),
  );
  // WF-05 Q-8 (F-13): Kế toán ghi kết quả đã kiểm trên cổng NCC
  registerMockRoute(
    "POST",
    "/einvoices/:id/portal-result",
    versioned(P.approve, (i, body) => {
      if (i.status !== "SUBMITTING") return transition();
      const form = body instanceof FormData ? body : null;
      if (form?.get("outcome") === "ISSUED") {
        Object.assign(i, {
          status: "ISSUED",
          invoiceNumber: Number(form.get("invoiceNumber") ?? 0) || nextInvoiceNumber(),
          symbol: mockEInvoiceSettings().series[0]?.symbol ?? null,
          issuedAt: nowIso(),
          issuedVia: EINVOICE_ISSUED_VIA_PORTAL,
        });
      } else {
        Object.assign(i, {
          status: "REJECTED",
          rejectionCode: "REFUSED_BY_TAX_AUTHORITY",
          rejectionMessage: String(form?.get("note") ?? ""),
          watchUntil: new Date(Date.now() + EINVOICE_TIMING.watchMs).toISOString(),
        });
      }
      return touch(i);
    }),
  );
  // WF-05 BE-11 (F-15): bản giảm do giao thất bại cho hoá đơn gốc đã bị đánh dấu
  registerMockRoute(
    "POST",
    "/einvoices/:id/delivery-failure-reduction",
    versioned(P.create, (i) => {
      if (!deliveryFailureReductionAllowed(i))
        return fail(409, "EINVOICE_REVERSAL_NOT_APPLICABLE", "Not applicable");
      const reduction = correctionOf(i, "ADJUSTMENT", "DELIVERY_FAILED", "Giao không thành công");
      reduction.lines = i.lines.map((line) => ({ ...line, quantity: -line.quantity }));
      i.reversedAt = nowIso();
      i.version += 1;
      return ok(detail(reduction));
    }),
  );
  // WF-05 Q-8 (F-13): hoá đơn giảm Kế toán làm trên cổng NCC
  registerMockRoute("POST", "/einvoices/:id/external-reductions", async (config) => {
    if (!(await can(P.approve))) return forbidden();
    const original = byId(pathParams(config).id ?? "");
    if (!original) return notFound();
    const raw: unknown = config.data;
    const form = raw instanceof FormData ? raw : null;
    // BE G3 `recordExternalReduction`: các ô bắt buộc trước mọi thứ (XML là hoá đơn theo luật)
    if (!form?.get("xml") || !form.get("pdf") || !text(form.get("note")))
      return fail(
        400,
        "VALIDATION_FAILED",
        "templateCode, symbol, issueDate, xml, pdf, note required",
      );
    // Audit r2 M-10: cùng luật cờ `externalReductionAllowed` trên chi tiết (`externalReductions`)
    const options = externalReductions(original);
    if (!options.externalReductionAllowed)
      return fail(409, "EINVOICE_EXTERNAL_REDUCTION_NOT_APPLICABLE", "Not applicable");
    const rawBasis = text(form.get("basis"));
    const basis = rawBasis === "RETURN" || rawBasis === "ERROR" ? rawBasis : "DELIVERY_FAILED";
    const returnRequestId = text(form.get("returnRequestId")) || null;
    const voidedAdjustmentId = text(form.get("voidedAdjustmentId")) || null;
    // BE `EInvoicePortalReductions.record`: `voidedAdjustmentId` chỉ đi với ERROR; ERROR đòi nó, không kèm returnRequestId
    if (basis === "ERROR" && (!voidedAdjustmentId || returnRequestId))
      return fail(
        400,
        "VALIDATION_FAILED",
        "voidedAdjustmentId: required for an error, and no returnRequestId",
      );
    if (basis !== "ERROR" && voidedAdjustmentId)
      return fail(400, "VALIDATION_FAILED", "voidedAdjustmentId: only with basis ERROR");
    // CF-4 / CF-10 `recordRest`: hoá đơn phần còn lại chỉ DELIVERY_FAILED, không kèm id nào
    if (
      !original.shipmentId &&
      (basis !== "DELIVERY_FAILED" || returnRequestId || voidedAdjustmentId)
    )
      return fail(400, "VALIDATION_FAILED", "basis: DELIVERY_FAILED for the shipping fee waived");
    if (basis === "RETURN" && !returnRequestId)
      return fail(400, "VALIDATION_FAILED", "returnRequestId is required for basis RETURN");
    const draft =
      basis === "ERROR"
        ? errorRecordable(original).find((o) => o.id === voidedAdjustmentId)
        : undefined;
    if (
      !options.externalReductionBases.includes(basis) ||
      (basis === "RETURN" &&
        !options.externalReductionReturns.some((row) => row.returnRequestId === returnRequestId)) ||
      (basis === "ERROR" && !draft)
    )
      return fail(409, "EINVOICE_EXTERNAL_REDUCTION_NOT_APPLICABLE", "Not applicable");
    const issueDate = text(form.get("issueDate")) || nowIso().slice(0, 10);
    // BE `requireSameSeller`: không trước ngày của hoá đơn bị giảm (400 không kèm ô)
    if (issueDate < original.issueDate)
      return fail(
        400,
        "VALIDATION_FAILED",
        `issueDate: not before the invoice it reduces (${original.issueDate})`,
      );
    if (draft && !holdsWhatErrorTakesOff(original, draft))
      return fail(409, "EINVOICE_EXTERNAL_REDUCTION_NOT_APPLICABLE", "Holds fewer of those goods");
    const reduction = correctionOf(
      original,
      "ADJUSTMENT",
      basis,
      draft?.correctionReason ?? text(form.get("note")),
    );
    Object.assign(reduction, {
      returnRequestId,
      voidedAdjustmentId,
      status: "ISSUED",
      symbol: text(form.get("symbol")) || null,
      invoiceNumber: Number(form.get("invoiceNumber") ?? 0) || null,
      issueDate,
      issuedAt: nowIso(),
      issuedVia: EINVOICE_ISSUED_VIA_PORTAL,
      // BE `recordedErrorReduction`: đúng các dòng và văn bản thoả thuận của bản nháp đã huỷ
      agreement: draft?.agreement ?? null,
      lines: draft
        ? draft.lines.map((line) => ({ ...line }))
        : original.shipmentId
          ? original.lines.map((line) => ({ ...line, quantity: -line.quantity }))
          : restShippingReduction(original),
    });
    return ok(detail(reduction));
  });
  // Audit r2 einvoice M-1: gửi lại hoá đơn qua e-mail — quyền `customer-legal-profiles:UPDATE` (không phải `einvoices`)
  registerMockRoute("POST", "/einvoices/:id/email", async (config) => {
    if (!(await can(EINVOICE_RESEND_EMAIL_PERMISSION as PermissionCode))) return forbidden();
    const invoice = byId(pathParams(config).id ?? "");
    if (!invoice) return notFound();
    if (invoice.status !== "ISSUED" && invoice.status !== "REPLACED")
      return fail(409, "EINVOICE_NOT_ISSUED", "Not issued");
    if (invoice.warnings.includes("SIGNATURE_INVALID"))
      return fail(409, "EINVOICE_INVALID_TRANSITION", "Signature invalid", undefined, {
        reason: "SIGNATURE_INVALID",
      });
    if (!invoice.buyer.email)
      return fail(409, "EINVOICE_BUYER_PROFILE_INCOMPLETE", "No invoice e-mail", undefined, {
        missing: ["EMAIL"],
      });
    return ok({ einvoiceId: invoice.id, recipient: invoice.buyer.email, requestedAt: nowIso() });
  });
  // BO-09: chữ ký số — mock coi mọi hoá đơn đã phát hành ký hợp lệ; tệp tải lên → SHA1_UNCHECKED
  registerMockRoute("GET", "/einvoices/:id/signature", async (config) => {
    if (!(await can(P.read))) return forbidden();
    const invoice = byId(pathParams(config).id ?? "");
    if (!invoice) return notFound();
    if (!invoice.issuedAt) return fail(409, "EINVOICE_NOT_ISSUED", "Not issued");
    return ok(signatureOf("VALID", invoice.issuedAt));
  });
  registerMockRoute("POST", "/einvoices/signature-checks", async () =>
    (await can(P.read)) ? ok(signatureOf("SHA1_UNCHECKED", nowIso())) : forbidden(),
  );
  registerMockRoute(
    "POST",
    "/einvoices/:id/reconciliation",
    versioned(P.approve, (i) => {
      settle(i, true);
      return ok(detail(i));
    }),
  );
  registerMockRoute(
    "POST",
    "/einvoices/:id/adjustments",
    versioned(P.create, (i, body) => {
      if (i.status !== "ISSUED") return fail(409, "EINVOICE_NOT_IN_FORCE", "Not in force");
      if (
        mockEInvoices().some(
          (o) =>
            o.originalEInvoiceId === i.id &&
            o.type === "REPLACEMENT" &&
            o.status !== "VOIDED_DRAFT",
        )
      )
        return fail(409, "EINVOICE_CORRECTION_FORM_FIXED", "Being replaced");
      const lines = Array.isArray(body.lines) ? (body.lines as Record<string, unknown>[]) : [];
      const adjustment: MockEInvoice = {
        ...i,
        id: nextEInvoiceId(),
        type: "ADJUSTMENT",
        status: "DRAFT",
        adjusted: false,
        originalEInvoiceId: i.id,
        invoiceNumber: null,
        symbol: null,
        issuedAt: null,
        submittedAt: null,
        version: 0,
        warnings: [],
        correctionBasis: (text(body.basis) || "ERROR") as MockEInvoice["correctionBasis"],
        correctionReason: text(body.reason),
        agreement: null,
        returnRequestId: text(body.returnRequestId) || null,
        issueDate: nowIso().slice(0, 10),
        lines: lines.flatMap((l) => {
          const base = i.lines.find((line) => line.id === l.originalLineId);
          return base ? [{ ...base, quantity: Number(l.quantity ?? 0) }] : [];
        }),
      };
      adjustment.code = `HDDT-${adjustment.id.replace("EINV-", "")}`;
      mockEInvoices().push(adjustment);
      return ok(detail(adjustment));
    }),
  );
  registerMockRoute(
    "POST",
    "/einvoices/:id/replacements",
    versioned(P.create, (i, body) => {
      if (i.status !== "ISSUED") return fail(409, "EINVOICE_NOT_IN_FORCE", "Not in force");
      // docs 21 BR-08: hoá đơn đã điều chỉnh không thay thế được
      if (i.adjusted) return fail(409, "EINVOICE_CORRECTION_FORM_FIXED", "Adjusted");
      const replacement: MockEInvoice = {
        ...i,
        id: nextEInvoiceId(),
        type: "REPLACEMENT",
        status: "DRAFT",
        originalEInvoiceId: i.id,
        invoiceNumber: null,
        symbol: null,
        issuedAt: null,
        submittedAt: null,
        version: 0,
        correctionBasis: "ERROR",
        correctionReason: text(body.reason),
        agreement: null,
      };
      replacement.code = `HDDT-${replacement.id.replace("EINV-", "")}`;
      mockEInvoices().push(replacement);
      return ok(detail(replacement));
    }),
  );
  registerMockRoute(
    "PUT",
    "/einvoices/:id/agreement",
    versioned(P.update, (i, body) => {
      const form = body instanceof FormData ? body : null;
      i.agreement = {
        number: String(form?.get("number") ?? "TT"),
        date: String(form?.get("date") ?? nowIso().slice(0, 10)),
      };
      return touch(i);
    }),
  );
  registerMockRoute("GET", "/einvoices/:id/agreement", async (config) => {
    const invoice = byId(pathParams(config).id ?? "");
    return invoice?.agreement
      ? ok({ url: `https://files.example/${invoice.code}-agreement.pdf`, expiresAt: nowIso() })
      : notFound();
  });
  registerMockRoute("GET", "/einvoices/:id/error-notices", async (config) =>
    ok(
      mockErrorNotices()
        .filter((n) => n.einvoiceId === pathParams(config).id)
        .map(noticeWire),
    ),
  );
  registerMockRoute("POST", "/einvoices/:id/error-notices", async (config) => {
    if (!(await can(P.approve))) return forbidden();
    const invoice = byId(pathParams(config).id ?? "");
    if (!invoice) return notFound();
    if (
      mockErrorNotices().some(
        (n) => n.einvoiceId === invoice.id && (n.status === "DRAFT" || n.status === "SENT"),
      )
    )
      return fail(409, "EINVOICE_ERROR_NOTICE_NOT_SENDABLE", "Another notice is open");
    const body = bodyOf(config);
    const notice = {
      id: nextNoticeId(),
      einvoiceId: invoice.id,
      reason: text(body.reason),
      correctBuyerName: text(body.correctBuyerName) || null,
      correctBuyerAddress: text(body.correctBuyerAddress) || null,
      status: "SENT" as const,
      recordedAt: nowIso(),
      sentAt: nowIso(),
    };
    mockErrorNotices().push(notice);
    return ok(noticeWire(notice));
  });
  registerMockRoute("POST", "/einvoices/:id/error-notices/:noticeId/sending", async (config) => {
    const notice = mockErrorNotices().find((n) => n.id === pathParams(config).noticeId);
    if (!notice) return fail(404, "EINVOICE_ERROR_NOTICE_NOT_FOUND", "Not found");
    if (notice.status === "ACCEPTED" || notice.status === "REJECTED")
      return fail(409, "EINVOICE_ERROR_NOTICE_NOT_SENDABLE", "Answered");
    notice.status = "ACCEPTED";
    return ok(noticeWire(notice));
  });
  registerSettingsRoutes();
}

/** Một điều chỉnh / thay thế mới của hoá đơn `original`, đã đưa vào kho mock. */
function correctionOf(
  original: MockEInvoice,
  type: MockEInvoice["type"],
  basis: MockEInvoice["correctionBasis"],
  reason: string,
): MockEInvoice {
  const correction: MockEInvoice = {
    ...original,
    id: nextEInvoiceId(),
    type,
    status: "DRAFT",
    adjusted: false,
    originalEInvoiceId: original.id,
    invoiceNumber: null,
    symbol: null,
    issuedAt: null,
    submittedAt: null,
    version: 0,
    warnings: [],
    correctionBasis: basis,
    correctionReason: reason,
    agreement: null,
    reversedAt: null,
    issuedVia: null,
    issueDate: nowIso().slice(0, 10),
  };
  correction.code = `HDDT-${correction.id.replace("EINV-", "")}`;
  mockEInvoices().push(correction);
  return correction;
}

const signatureOf = (status: string, at: string) => ({
  status,
  valid: status === "VALID",
  signer: MOCK_SELLER.name,
  signerTaxCode: MOCK_SELLER.taxCode,
  signerOrganization: MOCK_SELLER.name,
  issuer: "CA thử nghiệm",
  signingTime: at,
  certificateValidFrom: "2026-01-01T00:00:00Z",
  certificateValidTo: "2027-12-31T00:00:00Z",
  certificateValidAtSigning: true,
  buyerSigned: false,
  chainChecked: false,
});

const noticeWire = (n: ReturnType<typeof mockErrorNotices>[number]) => ({
  ...n,
  formCode: "04/SS-HDDT",
  formName: "Thông báo hoá đơn điện tử có sai sót",
  subject: "BUYER_NAME_ADDRESS",
  recordedBy: "USER-ACC-01",
});

function registerSettingsRoutes() {
  const S = EINVOICE_SETTINGS_PERMISSIONS;
  const wire = () => ({ ...mockEInvoiceSettings(), endpoint: "https://sandbox.example/einvoice" });
  const provider = () => {
    const s = mockEInvoiceSettings();
    return {
      provider: s.provider,
      environment: s.environment,
      username: s.username,
      secretSet: s.secretSet,
      active: true,
      autoIssue: s.autoIssue,
      version: s.version,
      // WF-05 F-11: cờ khả năng của NCC
      accountInDeployment: s.provider === "SEPAY_EINVOICE",
      deploymentAccountReady: s.provider === "SEPAY_EINVOICE" ? true : null,
      issuesCorrections: true,
      adjustsReplacements: s.provider !== "SEPAY_EINVOICE",
      sendsErrorNotices: s.provider === "SANDBOX",
    };
  };
  const bump = (patch: Partial<ReturnType<typeof mockEInvoiceSettings>>) =>
    setMockEInvoiceSettings({
      ...mockEInvoiceSettings(),
      ...patch,
      version: mockEInvoiceSettings().version + 1,
    });
  registerMockRoute("GET", "/einvoice-settings", async () =>
    (await can(S.read)) ? ok(wire()) : forbidden(),
  );
  registerMockRoute("PUT", "/einvoice-settings", async (config) => {
    if (!(await can(S.update))) return forbidden();
    const body = bodyOf(config);
    if (Number(body.version) !== mockEInvoiceSettings().version) return optimisticLock();
    bump({ autoIssue: body.autoIssue === true });
    return ok(wire());
  });
  registerMockRoute("GET", "/einvoice-settings/providers", async () =>
    (await can(S.read)) ? ok([provider()]) : forbidden(),
  );
  registerMockRoute("PUT", "/einvoice-settings/providers/:provider/account", async (config) => {
    if (!(await can(S.update))) return forbidden();
    // BE `storeAccount`: sandbox không có tài khoản; SePay đọc tài khoản từ biến môi trường (BO-04)
    const code = pathParams(config).provider;
    if (code === "SANDBOX" || code === "SEPAY_EINVOICE")
      return fail(400, "VALIDATION_FAILED", "provider", [
        { field: "provider", message: "This provider's account is not stored here" },
      ]);
    const body = bodyOf(config);
    bump({
      environment: body.environment === "PRODUCTION" ? "PRODUCTION" : "SANDBOX",
      username: text(body.username),
      secretSet: mockEInvoiceSettings().secretSet || !!text(body.secret),
    });
    return ok(provider());
  });
  registerMockRoute("PUT", "/einvoice-settings/providers/:provider/series", async (config) => {
    if (!(await can(S.update))) return forbidden();
    const body = bodyOf(config);
    // BE `useSeries`: NCC thật bắt buộc mã mẫu của NCC, sandbox không có (BO-10)
    const sandbox = pathParams(config).provider === "SANDBOX";
    if (sandbox === !!text(body.providerTemplateCode))
      return fail(400, "VALIDATION_FAILED", "providerTemplateCode", [
        {
          field: "providerTemplateCode",
          message: sandbox ? "Sandbox không có mã mẫu riêng" : "Nhập mã mẫu của nhà cung cấp",
        },
      ]);
    const series = { templateCode: "1", symbol: text(body.symbol), year: Number(body.year) };
    bump({
      series: [series, ...mockEInvoiceSettings().series.filter((s) => s.year !== series.year)],
    });
    return ok(null);
  });
  registerMockRoute("POST", "/einvoice-settings/providers/:provider/activation", async () =>
    (await can(S.update)) ? ok(provider()) : forbidden(),
  );
}
