/** Thanh toán theo hợp đồng — API layer (BE payment module). Parse tại biên. */

import { api } from "@/lib/api/client";
import { getFile } from "@/lib/api/file-download";

import {
  installmentDtoSchema,
  installmentPageDtoSchema,
  orderInstallmentsDtoSchema,
  orderRefundDtoSchema,
  orderRefundPageDtoSchema,
  receiptDtoSchema,
  receiptPageDtoSchema,
  receiptSummaryDtoSchema,
  receivablePageDtoSchema,
  receivableReportDtoSchema,
  receivableTotalsSchema,
} from "./schemas";

import type {
  InstallmentApiStatus,
  InstallmentMilestone,
  ReceiptApiStatus,
} from "@/constants/payment";
import type { ListQueryParams, PaginatedResponse } from "@/lib/api/query-factory";
import { receivableAging } from "./selectors";

import type {
  Installment,
  OffsetReceiptInput,
  OrderInstallments,
  OrderRefund,
  PaymentReceipt,
  ReceiptInput,
  ReceiptSummary,
  Receivable,
  ReceivableTotals,
  RefundRecordInput,
  VoidInput,
} from "./types";

const INSTALLMENTS = "/installments";
const RECEIPTS = "/payment-receipts";
const REFUNDS = "/refunds";
const RECEIVABLES = "/reports/receivables";
const TAX_CODE = /^(\d{10}(-\d{3})?|\d{12})$/;
const seg = encodeURIComponent;

function pageQuery(params: ListQueryParams) {
  const query = new URLSearchParams({
    page: String(Math.max(0, params.page ?? 0)),
    size: String(params.size ?? 15),
  });
  if (params.sort) query.set("sort", params.sort);
  return query;
}

/* ── Đợt thanh toán ─────────────────────────────────────────────────── */

export interface ListInstallmentParams extends ListQueryParams {
  customerId?: string;
  /** BE-16: tên khách chứa (không phân biệt hoa thường / dấu) hoặc mã số thuế chứa; > 1000 khách khớp → 400. */
  search?: string;
  orderId?: string;
  /** BE nhận MỘT trạng thái (enum), không phải danh sách; quá hạn lọc bằng `overdue=true`. */
  status?: InstallmentApiStatus;
  milestone?: InstallmentMilestone;
  /** `YYYY-MM-DD`: chỉ đợt có hạn trả trước ngày này. */
  dueBefore?: string;
  /** true = mốc đã đến (đang đến hạn), false = còn chờ mốc. */
  reached?: boolean;
  /** BE-5: true = đã đến mốc và còn nợ (DUE / PARTIALLY_PAID); không truyền = không lọc. */
  owing?: boolean;
  /** true = chỉ đợt quá hạn (BE tính từ hạn trả; quá hạn không còn là trạng thái). */
  overdue?: boolean;
  /** Q-9 / Q-10: chỉ khách người gọi đang phụ trách / lo thay hôm nay (BE `SalesReach.responsible()`). */
  responsibleToMe?: boolean;
  /** `dueDate|seq|amount|status|createdAt[,asc|desc]` — mặc định `dueDate` tăng dần. */
  sort?: string;
}

export async function listInstallments(
  params: ListInstallmentParams,
  signal?: AbortSignal,
): Promise<PaginatedResponse<Installment>> {
  const query = pageQuery(params);
  if (params.customerId) query.set("customerId", params.customerId);
  if (params.search) query.set("search", params.search);
  if (params.orderId) query.set("orderId", params.orderId);
  if (params.status) query.set("status", params.status);
  if (params.milestone) query.set("milestone", params.milestone);
  if (params.dueBefore) query.set("dueBefore", params.dueBefore);
  if (params.reached !== undefined) query.set("reached", String(params.reached));
  if (params.owing) query.set("owing", "true");
  if (params.overdue !== undefined) query.set("overdue", String(params.overdue));
  if (params.responsibleToMe) query.set("responsibleToMe", "true");
  const { data } = await api.get<unknown>(INSTALLMENTS, { params: query, signal });
  return installmentPageDtoSchema.parse(data);
}

export async function getInstallment(id: string, signal?: AbortSignal): Promise<Installment> {
  const { data } = await api.get<unknown>(`${INSTALLMENTS}/${seg(id)}`, { signal });
  return installmentDtoSchema.parse(data);
}

export async function getOrderInstallments(
  orderId: string,
  signal?: AbortSignal,
): Promise<OrderInstallments> {
  const { data } = await api.get<unknown>(`${INSTALLMENTS}/orders/${seg(orderId)}`, { signal });
  return orderInstallmentsDtoSchema.parse(data);
}

/* ── Phiếu thu ──────────────────────────────────────────────────────── */

export interface ListReceiptParams extends ListQueryParams {
  customerId?: string;
  status?: ReceiptApiStatus;
  /** Mã tham chiếu sao kê — BE khớp chính xác. */
  reference?: string;
  /**
   * bo-24 (BE PR #497): một phần tên / MST khách, số hợp đồng hoặc số đơn của đợt phiếu đã trả. Danh sách, `/summary` và
   * `/export` cùng nhận; BE cũ bỏ qua.
   */
  search?: string;
  /** `YYYY-MM-DD`, gồm cả hai đầu; từ > đến thì BE trả 400 `VALIDATION_FAILED` nên FE chặn trước. */
  receivedFrom?: string;
  receivedTo?: string;
  /** `receivedOn|recordedAt|amount[,asc|desc]` — mặc định `recordedAt` giảm dần. */
  sort?: string;
}

export async function listReceipts(
  params: ListReceiptParams,
  signal?: AbortSignal,
): Promise<PaginatedResponse<PaymentReceipt>> {
  const query = pageQuery(params);
  receiptFilterQuery(params, query);
  const { data } = await api.get<unknown>(RECEIPTS, { params: query, signal });
  return receiptPageDtoSchema.parse(data);
}

/** Bộ lọc chung của danh sách, `/summary` và `/export` (BE `ReceiptFilter`). */
export type ReceiptFilterParams = Pick<
  ListReceiptParams,
  "customerId" | "status" | "reference" | "search" | "receivedFrom" | "receivedTo"
>;

function receiptFilterQuery(params: ReceiptFilterParams, query = new URLSearchParams()) {
  if (params.customerId) query.set("customerId", params.customerId);
  if (params.status) query.set("status", params.status);
  if (params.reference?.trim()) query.set("reference", params.reference.trim());
  if (params.search?.trim()) query.set("search", params.search.trim());
  if (params.receivedFrom) query.set("receivedFrom", params.receivedFrom);
  if (params.receivedTo) query.set("receivedTo", params.receivedTo);
  return query;
}

export async function getReceiptSummary(
  filter: ReceiptFilterParams,
  signal?: AbortSignal,
): Promise<ReceiptSummary> {
  const { data } = await api.get<unknown>(`${RECEIPTS}/summary`, {
    params: receiptFilterQuery(filter),
    signal,
  });
  return receiptSummaryDtoSchema.parse(data);
}

const XLSX_ACCEPT =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/json";

/** Excel các phiếu thu khớp bộ lọc (BE `payment-receipts:EXPORT`, tối đa 50.000 dòng). */
export function exportReceipts(filter: ReceiptFilterParams, fallbackName: string) {
  const query = receiptFilterQuery(filter).toString();
  return getFile(
    `${RECEIPTS}/export${query ? `?${query}` : ""}`,
    fallbackName,
    undefined,
    XLSX_ACCEPT,
  );
}

export async function getReceipt(id: string, signal?: AbortSignal): Promise<PaymentReceipt> {
  const { data } = await api.get<unknown>(`${RECEIPTS}/${seg(id)}`, { signal });
  return receiptDtoSchema.parse(data);
}

/** Lập phiếu thu: số tiền gửi dạng số (BE `BigDecimal`, nguyên đồng). */
export async function recordReceipt(input: ReceiptInput): Promise<PaymentReceipt> {
  const { data } = await api.post<unknown>(RECEIPTS, {
    customerId: input.customerId,
    reference: input.reference,
    receivedOn: input.receivedOn,
    ...(input.note ? { note: input.note } : {}),
    lines: input.lines.map((line) => ({
      installmentId: line.installmentId,
      amount: Number(line.amount),
    })),
  });
  return receiptDtoSchema.parse(data);
}

/**
 * Phiếu thu đối trừ (P8, docs 15 §4.2 bước 6c, BR-36): `kind = OFFSET`, đúng một dòng, không mã sao kê, không ngày nhận
 * (BE lấy hôm nay). Cùng endpoint `POST /payment-receipts`, cùng quyền `payment-receipts:CREATE`.
 */
export async function recordOffsetReceipt(input: OffsetReceiptInput): Promise<PaymentReceipt> {
  const { data } = await api.post<unknown>(RECEIPTS, {
    customerId: input.customerId,
    kind: "OFFSET",
    customerCreditId: input.customerCreditId,
    ...(input.note ? { note: input.note } : {}),
    lines: [{ installmentId: input.installmentId, amount: Number(input.amount) }],
  });
  return receiptDtoSchema.parse(data);
}

export async function voidReceipt(input: { id: string } & VoidInput): Promise<PaymentReceipt> {
  const { data } = await api.post<unknown>(`${RECEIPTS}/${seg(input.id)}/void`, {
    reason: input.reason,
    holdOrders: input.holdOrders,
  });
  return receiptDtoSchema.parse(data);
}

/* ── Hoàn tiền ──────────────────────────────────────────────────────── */

export interface ListRefundParams extends ListQueryParams {
  customerId?: string;
  /** true = chỉ đơn chưa hoàn đủ. */
  outstanding?: boolean;
  /** Q-9 / Q-10: chỉ khách người gọi đang phụ trách / lo thay hôm nay (BE `SalesReach.responsible()`). */
  responsibleToMe?: boolean;
}

export async function listRefunds(
  params: ListRefundParams,
  signal?: AbortSignal,
): Promise<PaginatedResponse<OrderRefund>> {
  const query = pageQuery(params);
  if (params.customerId) query.set("customerId", params.customerId);
  if (params.outstanding !== undefined) query.set("outstanding", String(params.outstanding));
  if (params.responsibleToMe) query.set("responsibleToMe", "true");
  const { data } = await api.get<unknown>(REFUNDS, { params: query, signal });
  return orderRefundPageDtoSchema.parse(data);
}

export async function getOrderRefund(orderId: string, signal?: AbortSignal): Promise<OrderRefund> {
  const { data } = await api.get<unknown>(`${REFUNDS}/orders/${seg(orderId)}`, { signal });
  return orderRefundDtoSchema.parse(data);
}

export async function recordRefund(
  input: { orderId: string } & RefundRecordInput,
): Promise<OrderRefund> {
  const { data } = await api.post<unknown>(`${REFUNDS}/orders/${seg(input.orderId)}/records`, {
    amount: Number(input.amount),
    refundedOn: input.refundedOn,
    reference: input.reference,
    ...(input.note ? { note: input.note } : {}),
  });
  return orderRefundDtoSchema.parse(data);
}

export async function voidRefundRecord(input: {
  recordId: string;
  reason: string;
}): Promise<OrderRefund> {
  const { data } = await api.post<unknown>(`${REFUNDS}/records/${seg(input.recordId)}/void`, {
    reason: input.reason,
  });
  return orderRefundDtoSchema.parse(data);
}

/* ── Công nợ phải thu theo khách (R5-11) ─────────────────────────────── */

export interface ListReceivableParams extends ListQueryParams {
  /** Tên / mã khách / mã số thuế. */
  search?: string;
  /** Only the customers with something late, a late payment on signing included (BE `overdueOnly`). */
  overdueOnly?: boolean;
}

/**
 * `GET /reports/receivables` (the BE receivables report; R5-11 added `search`): one row per customer — owed, overdue,
 * oldest due date, aging, overdue on-signing installments apart; most overdue first (overdue + signingOverdue). Mapped onto the screen's `Receivable` model; a 404 (an older BE) still
 * sends the page back to the installment list `owing=true`.
 */
export async function listReceivables(
  params: ListReceivableParams,
  signal?: AbortSignal,
): Promise<ReceivablePage> {
  const query = pageQuery(params);
  if (params.search) query.set("search", params.search);
  if (params.overdueOnly) query.set("overdueOnly", "true");
  const { data } = await api.get<unknown>(RECEIVABLES, { params: query, signal });
  const report = receivableReportDtoSchema.parse(data);
  const page = receivablePageDtoSchema.parse({
    ...report.rows,
    items: report.rows.items.map((row) => ({
      customerId: row.customerId,
      customerName: row.customerName ?? null,
      // The report's code is the tax code when the customer has one (10, 10-3 or 12 digits): shown once, as "MST …".
      customerCode: row.customerCode && !TAX_CODE.test(row.customerCode) ? row.customerCode : null,
      taxCode: row.customerCode && TAX_CODE.test(row.customerCode) ? row.customerCode : null,
      owed: row.receivable,
      totalOwed: row.totalOwed ?? null,
      overdue: row.overdue,
      signingOverdue: row.signingOverdue ?? 0,
      oldestDueOn: row.oldestDueDate ?? null,
      aging: receivableAging(row),
      installmentCount: row.openItems ?? null,
      currency: row.currency ?? "VND",
      creditLimit: row.creditLimit ?? null,
      exposure: row.exposure ?? null,
      creditUsed: row.creditUsed ?? null,
      creditRemaining: row.creditRemaining ?? null,
    })),
  });
  const totals = (report.totals ?? []).map((t) =>
    receivableTotalsSchema.parse({
      currency: t.currency,
      customers: t.customers,
      owed: t.receivable,
      totalOwed: t.totalOwed ?? null,
      overdue: t.overdue,
      signingOverdue: t.signingOverdue ?? 0,
      aging: receivableAging(t),
      creditRemaining: t.creditRemaining ?? null,
    }),
  );
  return { ...page, totals };
}

/** Trang công nợ theo khách + tổng các cột trên mọi khách khớp bộ lọc. */
export type ReceivablePage = PaginatedResponse<Receivable> & { totals: ReceivableTotals[] };
