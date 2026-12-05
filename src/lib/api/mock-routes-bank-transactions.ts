/**
 * Mock routes — giao dịch ngân hàng SePay (BE `BankTransactionController`, PR #490 / #497, K2 BE #646):
 *
 * - GET  /bank-transactions?status&direction&from&to&amount&page&size   mới nhất trước; `status` nối dấu phẩy; `to` loại
 *   trừ; `direction` mặc định IN (ALL = cả hai chiều)
 * - GET  /bank-transactions/summary?status&direction&from&to&amount     số giao dịch + tổng tiền, cùng bộ lọc với bảng
 * - GET  /bank-transactions/:id   kèm `raw` (JSON gốc SePay, chuỗi) và `gateway`
 * - POST /bank-transactions/:id/assignment {customerId, lines, note}  gán vào đợt → phiếu thu (mã = mã ngân hàng)
 * - POST /bank-transactions/:id/ignore {reason}
 * Đọc: `payment-bank-transactions:READ`; gán / bỏ qua: `payment-bank-transactions:UPDATE`.
 *
 * Seed gắn vào phiếu thu có sẵn của `mock-payment-store` (cùng mã tham chiếu): hai chuyển khoản hệ thống đã tự lập phiếu,
 * một giao dịch có phiếu đã huỷ (nhầm khách), một chờ gán (không ghi mã đợt, đúng số còn nợ đợt 2 của ORD-2026-0013),
 * một đã bỏ qua và một vừa nhận. Mọi giao dịch mock là tiền vào: lọc tiền ra trả rỗng.
 */

import { registerMockRoute } from "./mock-adapter";
import { paymentCustomerRef } from "./mock-payment-customers";
import {
  MOCK_ACCOUNTANT_NAME,
  MOCK_BANK_TX,
  mockInstallments,
  mockReceipts,
  recentMockDay,
} from "./mock-payment-store";
import { bodyOf, fail, ok, pageOf, pathParams, queryOf, text } from "./mock-route-utils";
import { can, forbidden, recordReceipt } from "./mock-routes-payment";
import { mockCustomerUuid } from "./mock-routes-orders-store";

import type { MockReceipt } from "./mock-payment-store";
import type { AxiosRequestConfig } from "axios";

const READ = "payment-bank-transactions:READ";
const UPDATE = "payment-bank-transactions:UPDATE";
const ACCOUNT = "0071000888999";
const GATEWAY = "Vietcombank";

interface MockBankTransaction {
  id: string;
  providerTransactionId: string;
  amount: number;
  content: string;
  bankReference: string;
  paymentCode: string | null;
  transactionAt: string;
  source: "WEBHOOK" | "CATCH_UP";
  status: "RECEIVED" | "APPLIED" | "NEEDS_REVIEW" | "IGNORED";
  reviewReason: string | null;
  /** Khách hệ thống nhận ra từ nội dung (mã hợp đồng); null = không nhận ra. */
  customerId: string | null;
  /** Mã tham chiếu phiếu thu đã lập từ giao dịch (kể cả phiếu đã huỷ). */
  receiptReference: string | null;
  automatic: boolean;
  reviewedByName: string | null;
  reviewedAt: string | null;
  ignoreReason: string | null;
}

let transactions: MockBankTransaction[] = [];

/** Payload webhook SePay của giao dịch (chỉ để xem), BE trả nguyên văn ở `raw`. */
const rawOf = (t: MockBankTransaction) =>
  JSON.stringify({
    id: Number(t.providerTransactionId),
    gateway: GATEWAY,
    transactionDate: t.transactionAt.replace("T", " ").slice(0, 19),
    accountNumber: ACCOUNT,
    code: t.paymentCode,
    content: t.content,
    transferType: "in",
    transferAmount: t.amount,
    accumulated: null,
    subAccount: null,
    referenceCode: t.bankReference,
    description: `BankAPINotify ${t.content}`,
  });

const at = (day: string, time: string) => new Date(`${day}T${time}+07:00`).toISOString();

export function resetBankTransactionMockStore(): void {
  const recent = recentMockDay(2);
  const today = recentMockDay(0);
  transactions = [
    {
      id: "b4a1c000-0000-4000-8000-000000000005",
      providerTransactionId: "93240",
      amount: 30_000_000,
      content: "HD-20261108-000014-1 DOT1 CK DAT COC",
      bankReference: "FT26340000777",
      paymentCode: "HD-20261108-000014-1 DOT1",
      transactionAt: at(today, "08:42:00"),
      source: "WEBHOOK",
      status: "RECEIVED",
      reviewReason: null,
      customerId: mockCustomerUuid("CUS-0012"),
      receiptReference: null,
      automatic: false,
      reviewedByName: null,
      reviewedAt: null,
      ignoreReason: null,
    },
    {
      id: MOCK_BANK_TX.ha,
      providerTransactionId: "93118",
      amount: 5_000_000,
      content: "HD-20261108-000016-1 DOT2 tra bot",
      bankReference: "FT26339000555",
      paymentCode: "HD-20261108-000016-1 DOT2",
      transactionAt: at(recent, "10:05:00"),
      source: "WEBHOOK",
      status: "APPLIED",
      reviewReason: null,
      customerId: mockCustomerUuid("CUS-0007"),
      receiptReference: "FT26339000555",
      automatic: true,
      reviewedByName: null,
      reviewedAt: null,
      ignoreReason: null,
    },
    {
      id: "b4a1c000-0000-4000-8000-000000000003",
      providerTransactionId: "92911",
      amount: 25_000_000,
      content: "CK tien hang dot giao 1 Nguyen Van Dat",
      bankReference: "FT26320000444",
      paymentCode: null,
      transactionAt: at("2026-11-16", "14:20:00"),
      source: "WEBHOOK",
      status: "NEEDS_REVIEW",
      reviewReason: "NO_INSTALLMENT_NAMED",
      customerId: null,
      receiptReference: null,
      automatic: false,
      reviewedByName: null,
      reviewedAt: null,
      ignoreReason: null,
    },
    {
      id: MOCK_BANK_TX.voided,
      providerTransactionId: "92850",
      amount: 30_000_000,
      content: "HD-20261108-000014-1 DOT1",
      bankReference: "FT26311999333",
      paymentCode: "HD-20261108-000014-1 DOT1",
      transactionAt: at("2026-11-09", "09:12:00"),
      source: "CATCH_UP",
      status: "NEEDS_REVIEW",
      reviewReason: "RECEIPT_VOIDED",
      customerId: mockCustomerUuid("CUS-0012"),
      receiptReference: "FT26311999333",
      automatic: true,
      reviewedByName: null,
      reviewedAt: null,
      ignoreReason: null,
    },
    {
      id: "b4a1c000-0000-4000-8000-000000000006",
      providerTransactionId: "92801",
      amount: 1_500_000,
      content: "Chuyen tien noi bo hoan ung",
      bankReference: "FT26310000123",
      paymentCode: null,
      transactionAt: at("2026-11-07", "16:00:00"),
      source: "WEBHOOK",
      status: "IGNORED",
      reviewReason: null,
      customerId: null,
      receiptReference: null,
      automatic: false,
      reviewedByName: MOCK_ACCOUNTANT_NAME,
      reviewedAt: at("2026-11-07", "17:10:00"),
      ignoreReason: "Chuyển khoản nội bộ, không phải tiền khách",
    },
    {
      id: MOCK_BANK_TX.dat,
      providerTransactionId: "92704",
      amount: 20_000_000,
      content: "HD-20261108-000013-1 DOT1",
      bankReference: "FT26313123456",
      paymentCode: "HD-20261108-000013-1 DOT1",
      transactionAt: at("2026-11-05", "09:15:00"),
      source: "WEBHOOK",
      status: "APPLIED",
      reviewReason: null,
      customerId: mockCustomerUuid("CUS-0009"),
      receiptReference: "FT26313123456",
      automatic: true,
      reviewedByName: null,
      reviewedAt: null,
      ignoreReason: null,
    },
  ];
}

const receiptOf = (t: MockBankTransaction): MockReceipt | undefined =>
  t.receiptReference === null
    ? undefined
    : (mockReceipts().find((r) => r.reference === t.receiptReference && r.status === "RECORDED") ??
      mockReceipts().find((r) => r.reference === t.receiptReference));

/** BE `BankTransactionResponse` + K2 `BankEvidence`: đợt đã ghi vào, phiếu thu, khách. */
async function wireOf(t: MockBankTransaction) {
  const receipt = receiptOf(t);
  const matches = (receipt?.lines ?? []).flatMap((line) => {
    const i = mockInstallments().find((x) => x.installmentId === line.installmentId);
    return i
      ? [
          {
            installmentId: i.installmentId,
            installmentSeq: i.seq,
            installmentName: i.name,
            contractNumber: i.contractNumber,
            orderId: i.orderId,
            orderNumber: i.orderNumber,
            customerId: i.customerId,
          },
        ]
      : [];
  });
  const single = matches.length === 1 ? matches[0] : undefined;
  const customerId = receipt?.customerId ?? t.customerId;
  const customer = customerId ? await paymentCustomerRef(customerId) : null;
  return {
    id: t.id,
    direction: "IN",
    provider: "SEPAY",
    source: t.source,
    providerTransactionId: t.providerTransactionId,
    accountNumber: ACCOUNT,
    amount: t.amount,
    currency: "VND",
    content: t.content,
    bankReference: t.bankReference,
    paymentCode: t.paymentCode,
    transactionAt: t.transactionAt,
    receivedAt: t.transactionAt,
    status: t.status,
    reviewReason: t.reviewReason,
    customerId,
    customerCode: customer?.code ?? null,
    customerName: customer?.name ?? null,
    installmentId: single?.installmentId ?? null,
    receiptReference: t.receiptReference,
    matchedInstallments: matches,
    receiptNumber: receipt?.reference ?? null,
    installmentSeq: single?.installmentSeq ?? null,
    installmentName: single?.installmentName ?? null,
    contractNumber: single?.contractNumber ?? null,
    orderId: single?.orderId ?? null,
    orderNumber: single?.orderNumber ?? null,
    receiptId: receipt?.receiptId ?? null,
    automatic: t.automatic,
    decidedAt: t.reviewedAt ?? (receipt ? receipt.recordedAt : null),
    reviewedByName: t.reviewedByName,
    reviewedAt: t.reviewedAt,
    ignoreReason: t.ignoreReason,
    gateway: GATEWAY,
    raw: rawOf(t),
  };
}

/**
 * BE lọc `status` (nối dấu phẩy), `direction` (mặc định IN; ALL = cả hai), `from` ≤ giờ giao dịch < `to` (Instant), đúng
 * `amount`. Giao dịch mock đều là tiền vào.
 */
function filtered(config: AxiosRequestConfig): MockBankTransaction[] {
  const q = queryOf(config);
  const direction = q.get("direction") ?? "IN";
  if (direction !== "IN" && direction !== "ALL") return [];
  const statuses = (q.get("status") ?? "").split(",").filter(Boolean);
  const from = q.get("from");
  const to = q.get("to");
  const amount = q.get("amount");
  return transactions
    .filter(
      (t) =>
        (statuses.length === 0 || statuses.includes(t.status)) &&
        (!from || t.transactionAt >= new Date(from).toISOString()) &&
        (!to || t.transactionAt < new Date(to).toISOString()) &&
        (amount === null || t.amount === Number(amount)),
    )
    .sort((a, b) => b.transactionAt.localeCompare(a.transactionAt));
}

/** Tiền về chưa khớp đợt lúc này (RECEIVED + NEEDS_REVIEW) — ô "Đã nhận, chưa khớp đợt" của tổng quan tài chính. */
export function mockUnmatchedBankTotal(): { amount: number; count: number } {
  const open = transactions.filter((t) => t.status === "RECEIVED" || t.status === "NEEDS_REVIEW");
  return { amount: open.reduce((sum, t) => sum + t.amount, 0), count: open.length };
}

const byId = (config: AxiosRequestConfig) =>
  transactions.find((t) => t.id === pathParams(config).id);
const notFound = () => fail(404, "BANK_TRANSACTION_NOT_FOUND", "Bank transaction not found");
const notOpen = () =>
  fail(409, "BANK_TRANSACTION_NOT_REVIEWABLE", "This bank transaction is no longer waiting");

async function assign(config: AxiosRequestConfig) {
  if (!(await can(UPDATE))) return forbidden();
  const t = byId(config);
  if (!t) return notFound();
  if (t.status !== "NEEDS_REVIEW" && t.status !== "RECEIVED") return notOpen();
  const body = bodyOf(config);
  const lines = Array.isArray(body.lines) ? (body.lines as { amount: unknown }[]) : [];
  if (lines.reduce((sum, line) => sum + Number(line.amount), 0) > t.amount)
    return fail(
      409,
      "BANK_TRANSACTION_OVER_ASSIGNED",
      "The lines assign more than the bank transaction brought in",
    );
  // Mã phiếu thu = mã ngân hàng, ngày nhận = ngày giao dịch (giờ VN): FE không gửi hai trường này
  const saved = await recordReceipt(
    {
      ...body,
      reference: t.bankReference,
      receivedOn: new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(
        new Date(t.transactionAt),
      ),
    },
    {
      bankTransactionId: t.id,
      providerTransactionId: t.providerTransactionId,
      bankReference: t.bankReference,
    },
  );
  if (saved.status >= 400) return saved;
  Object.assign(t, {
    status: "APPLIED",
    reviewReason: null,
    customerId: text(body.customerId),
    receiptReference: t.bankReference,
    automatic: false,
    reviewedByName: MOCK_ACCOUNTANT_NAME,
    reviewedAt: new Date().toISOString(),
  });
  return ok(await wireOf(t));
}

async function ignore(config: AxiosRequestConfig) {
  if (!(await can(UPDATE))) return forbidden();
  const t = byId(config);
  if (!t) return notFound();
  const reason = text(bodyOf(config).reason);
  if (!reason || reason.length > 500)
    return fail(400, "VALIDATION_FAILED", "reason is required, at most 500 characters", [
      { field: "reason", message: "reason is required, at most 500 characters" },
    ]);
  if (t.status !== "NEEDS_REVIEW" && t.status !== "RECEIVED") return notOpen();
  Object.assign(t, {
    status: "IGNORED",
    ignoreReason: reason,
    reviewedByName: MOCK_ACCOUNTANT_NAME,
    reviewedAt: new Date().toISOString(),
  });
  return ok(await wireOf(t));
}

export function registerBankTransactionMockRoutes(): void {
  registerMockRoute("GET", "/bank-transactions", async (config) => {
    if (!(await can(READ))) return forbidden();
    const q = queryOf(config);
    const paged = pageOf(filtered(config), Number(q.get("page") ?? 0), Number(q.get("size") ?? 20));
    return ok({ ...paged, items: await Promise.all(paged.items.map(wireOf)) });
  });
  // Đăng ký trước `/bank-transactions/:id` để đoạn tĩnh thắng
  registerMockRoute("GET", "/bank-transactions/summary", async (config) => {
    if (!(await can(READ))) return forbidden();
    const rows = filtered(config);
    return ok({
      count: rows.length,
      totalAmount: rows.reduce((sum, t) => sum + t.amount, 0),
      currency: "VND",
    });
  });
  registerMockRoute("GET", "/bank-transactions/:id", async (config) => {
    if (!(await can(READ))) return forbidden();
    const t = byId(config);
    return t ? ok(await wireOf(t)) : notFound();
  });
  registerMockRoute("POST", "/bank-transactions/:id/assignment", assign);
  registerMockRoute("POST", "/bank-transactions/:id/ignore", ignore);
}

resetBankTransactionMockStore();
