/**
 * Dữ liệu và khung dựng cho test Sổ dòng tiền: payload đúng hợp đồng BE (`BankLedgerResponses`, mọi null viết ra), quyền nhập thẳng
 * theo mã (không theo tên vai trò), API giả lập theo URL (mẫu `finance-fixtures` của màn tài chính).
 */

import { Suspense } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { vi } from "vitest";

import { BANK_LEDGER_PERMISSIONS, PAYMENT_REFUND_PERMISSIONS } from "@/constants/permissions";
import { BANK_TRANSACTION_PERMISSIONS } from "@/constants/bank-transaction";
import { PAYMENT_RECEIPT_PERMISSIONS } from "@/constants/payment";
import { api } from "@/lib/api/client";
import { useAuthStore } from "@/lib/auth/auth-store";
import { TooltipProvider } from "@/components/ui/tooltip";

import type { PermissionCode } from "@/lib/auth";

// jsdom không có ResizeObserver / pointer capture / scrollIntoView mà bảng, menu "⋯" và ngăn trượt (Radix) dùng.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
Element.prototype.hasPointerCapture ??= () => false;
Element.prototype.setPointerCapture ??= () => {};
Element.prototype.releasePointerCapture ??= () => {};
Element.prototype.scrollIntoView ??= () => {};

export const LEDGER_PATH = "/bank-ledger";
export const MANUAL_PATH = "/bank-ledger/manual-receipts";
export const OPENINGS_PATH = "/bank-ledger/openings";
export const OPENING_DAY_PATH = (day: string) => `/bank-ledger/openings/${day}`;
export const PERIOD_URL = "?period=custom&from=2026-12-01&to=2026-12-05";

export const VIEW_AND_READ: PermissionCode[] = [
  BANK_LEDGER_PERMISSIONS.viewPage,
  BANK_LEDGER_PERMISSIONS.read,
];
export const ACCOUNTANT_LEDGER: PermissionCode[] = [
  ...VIEW_AND_READ,
  BANK_LEDGER_PERMISSIONS.export,
  BANK_LEDGER_PERMISSIONS.update,
  BANK_TRANSACTION_PERMISSIONS.viewPage,
  BANK_TRANSACTION_PERMISSIONS.read,
  BANK_TRANSACTION_PERMISSIONS.update,
  PAYMENT_RECEIPT_PERMISSIONS.viewPage,
  PAYMENT_REFUND_PERMISSIONS.viewPage,
];

const base = {
  subAccount: null,
  receiptId: null,
  receiptReference: null,
  refundRecordId: null,
  refundReference: null,
  orderNumber: null,
  customerId: null,
  customerName: null,
};

/** Năm giao dịch, mới nhất trước (đúng thứ tự BE). Số dư chạy từ 1.204.500.000 ₫. */
export const ROWS = [
  {
    ...base,
    id: "bt-5",
    transactionAt: "2026-12-04T00:58:00Z",
    providerTransactionId: "92704581",
    content: "CK KHONG NOI DUNG",
    gateway: "BIDV",
    bankReference: "FT2633860001",
    direction: "OUT",
    amount: 1_000_000,
    balance: 1_273_400_000,
    sepayBalance: 1_273_400_000,
    match: "UNMATCHED",
  },
  {
    ...base,
    id: "bt-4",
    transactionAt: "2026-12-03T09:05:00Z",
    providerTransactionId: "92704544",
    content: "HOAN TIEN RF20261203002",
    gateway: "Vietcombank",
    bankReference: "FT2633712004",
    direction: "OUT",
    amount: 3_200_000,
    balance: 1_274_400_000,
    sepayBalance: 1_274_400_000,
    match: "REFUND_MATCHED",
    refundRecordId: "rf-1",
    refundReference: "RF-20261203-002",
  },
  {
    ...base,
    id: "bt-3",
    transactionAt: "2026-12-03T03:22:00Z",
    providerTransactionId: "92704507",
    content: "CK QUANG CAO",
    gateway: "Techcombank",
    bankReference: "FT2633650119",
    direction: "IN",
    amount: 500_000,
    balance: 1_277_600_000,
    sepayBalance: 1_277_600_000,
    match: "IGNORED",
  },
  {
    ...base,
    id: "bt-2",
    transactionAt: "2026-12-02T07:31:00Z",
    providerTransactionId: "92704470",
    content: "HUONG VIET TT HD0350",
    gateway: "Vietcombank",
    bankReference: "FT2633521145",
    direction: "IN",
    amount: 67_600_000,
    balance: 1_277_100_000,
    sepayBalance: 1_277_100_000,
    match: "MATCHED",
    receiptId: "rc-1",
    receiptReference: "PT-1120",
    orderNumber: "SO-20261115-000004",
    customerId: "c-1",
    customerName: "Thực phẩm Hương Việt",
  },
  {
    ...base,
    id: "bt-1",
    transactionAt: "2026-12-01T06:20:00Z",
    providerTransactionId: "92704433",
    content: "LAU THAI PHO",
    gateway: "MBBank",
    bankReference: "FT2633310442",
    direction: "IN",
    amount: 5_000_000,
    balance: 1_209_500_000,
    sepayBalance: 1_209_500_000,
    match: "UNMATCHED",
  },
];

export const OPENING = {
  balance: 1_204_500_000,
  source: "ENTERED",
  enteredOn: "2026-12-01",
  enteredBy: "u-1",
  enteredByName: "Tạ Thị Hồng",
  enteredAt: "2026-12-01T01:30:00Z",
  note: "Sao kê 01/12",
  sepayBalance: 1_204_500_000,
};

export const LEDGER = {
  account: { accountNumber: "0071001234567", bankName: "Vietcombank" },
  from: "2026-12-01",
  to: "2026-12-05",
  opening: OPENING,
  in: { amount: 73_100_000, count: 3 },
  out: { amount: 4_200_000, count: 2 },
  closing: 1_273_400_000,
  byMatch: {
    matched: { amount: 67_600_000, count: 1 },
    unmatched: { amount: 6_000_000, count: 2 },
    ignored: { amount: 500_000, count: 1 },
    refundMatched: { amount: 3_200_000, count: 1 },
  },
  rows: ROWS,
  checks: {
    balanceMoves: {
      ok: true,
      opening: 1_204_500_000,
      in: 73_100_000,
      out: 4_200_000,
      closing: 1_273_400_000,
    },
    sepayBalance: { ok: true, closing: 1_273_400_000, sepay: 1_273_400_000 },
    inByMatch: {
      ok: true,
      in: 73_100_000,
      matched: 67_600_000,
      unmatched: 5_000_000,
      ignored: 500_000,
    },
    manualReceipts: { count: 2, amount: 15_000_000 },
  },
};

/** Sổ khi Kế toán chưa nhập số dư nào: không số dư đầu / cuối kỳ, số dư từng dòng và các phép đối chiếu theo số dư là null. */
export const LEDGER_NO_OPENING = {
  ...LEDGER,
  opening: null,
  closing: null,
  rows: ROWS.map((row) => ({ ...row, balance: null })),
  checks: {
    ...LEDGER.checks,
    balanceMoves: { ok: null, opening: null, in: 73_100_000, out: 4_200_000, closing: null },
    sepayBalance: { ok: null, closing: null, sepay: 1_273_400_000 },
  },
};

export const MANUAL_RECEIPT = {
  receiptId: "rc-9",
  reference: "PT-1098",
  receivedOn: "2026-12-02",
  amount: 10_000_000,
  customerId: "c-2",
  customerCode: "KH-0002",
  customerName: "Công ty TNHH Lẩu Thái Phố",
  note: "Tiền mặt",
  recordedBy: "u-1",
  recordedByName: "Tạ Thị Hồng",
  recordedAt: "2026-12-02T08:00:00Z",
};

export const OPENING_ENTRY = {
  id: "ob-1",
  balanceOn: "2026-12-01",
  balance: 1_204_500_000,
  note: "Sao kê 01/12",
  enteredBy: "u-1",
  enteredByName: "Tạ Thị Hồng",
  enteredAt: "2026-12-01T01:30:00Z",
  version: 3,
};

export const pageOf = <T,>(items: T[]) => ({
  items,
  page: 0,
  size: 20,
  totalElements: items.length,
  totalPages: items.length ? 1 : 0,
  hasNext: false,
  hasPrevious: false,
});

type Handler = (params: unknown, body?: unknown) => unknown;
export type Routes = Record<string, Handler>;

/** Giả lập `api.get / put / post` theo URL; `/identity/me/permissions` trả đúng quyền truyền vào. */
export function mockLedgerApi(
  grants: PermissionCode[],
  routes: { get?: Routes; put?: Routes; post?: Routes },
) {
  const wrap =
    (table: Routes | undefined, method: string, hasBody: boolean) =>
    async (url: string, second?: unknown, third?: unknown) => {
      if (method === "GET" && url === "/identity/me/permissions")
        return { data: { roles: [], permissions: grants, dataScope: "ALL" } };
      const handler = table?.[url];
      if (!handler) throw new Error(`Không có mock cho ${method} ${url}`);
      const config = (hasBody ? third : second) as { params?: unknown } | undefined;
      return { data: await handler(config?.params, hasBody ? second : undefined) };
    };
  const get = vi.spyOn(api, "get").mockImplementation(wrap(routes.get, "GET", false));
  const put = vi.spyOn(api, "put").mockImplementation(wrap(routes.put, "PUT", true));
  const post = vi.spyOn(api, "post").mockImplementation(wrap(routes.post, "POST", true));
  return {
    get,
    put,
    post,
    /** Tham số của các lần GET tới `url` (URLSearchParams / object → object). */
    calls: (url: string) =>
      get.mock.calls
        .filter(([target]) => target === url)
        .map(([, config]) => {
          const params = (config as { params?: unknown } | undefined)?.params;
          if (params instanceof URLSearchParams) return Object.fromEntries(params);
          return params && typeof params === "object"
            ? Object.fromEntries(Object.entries(params).map(([key, value]) => [key, String(value)]))
            : {};
        }),
  };
}

export function signIn() {
  useAuthStore.setState({
    user: {
      userId: "u-test",
      fullName: "Test",
      email: "t@example.com",
      roles: [],
      username: "test",
      status: "ACTIVE",
      lastLoginAt: null,
      mustChangePassword: false,
    },
    isAuthenticated: true,
    status: "authenticated",
    impersonatedRole: null,
  });
}

export function renderScreen(ui: React.ReactElement, searchParams = PERIOD_URL) {
  signIn();
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <NuqsTestingAdapter searchParams={searchParams} hasMemory>
        <TooltipProvider>
          <Suspense fallback={<div>loading</div>}>{ui}</Suspense>
        </TooltipProvider>
      </NuqsTestingAdapter>
    </QueryClientProvider>,
  );
}
