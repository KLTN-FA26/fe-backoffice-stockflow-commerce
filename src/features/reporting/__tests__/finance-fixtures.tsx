/**
 * Dữ liệu và khung dựng cho test màn tài chính: payload đúng hợp đồng `API.md` của BE-1, quyền nhập thẳng theo mã
 * (không theo tên vai trò), API giả lập theo URL (mẫu `test/api-screen.tsx`).
 */

import { vi } from "vitest";

import { REPORTING_FINANCE_PERMISSIONS } from "@/constants/permissions";
import { RECEIVABLES_REPORT_PERMISSIONS } from "@/constants/payment";
import { api } from "@/lib/api/client";
import { useAuthStore } from "@/lib/auth/auth-store";

import type { PermissionCode } from "@/lib/auth";

// jsdom không có ResizeObserver / pointer capture / scrollIntoView mà bảng và menu "⋯" (Radix) dùng.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
Element.prototype.hasPointerCapture ??= () => false;
Element.prototype.setPointerCapture ??= () => {};
Element.prototype.releasePointerCapture ??= () => {};
Element.prototype.scrollIntoView ??= () => {};

export const FINANCE_READ: PermissionCode[] = [
  REPORTING_FINANCE_PERMISSIONS.viewPage,
  REPORTING_FINANCE_PERMISSIONS.read,
];
export const ACCOUNTANT_FINANCE: PermissionCode[] = [
  ...FINANCE_READ,
  RECEIVABLES_REPORT_PERMISSIONS.viewPage,
  RECEIVABLES_REPORT_PERMISSIONS.read,
];

export const PAGE = {
  page: 0,
  size: 20,
  totalElements: 1,
  totalPages: 1,
  hasNext: false,
  hasPrevious: false,
};
export const bePageOf = <T,>(items: T[]) => ({
  ...PAGE,
  items,
  totalElements: items.length,
  totalPages: items.length ? 1 : 0,
});

export const OVERVIEW = {
  asOf: "2026-12-05",
  from: "2026-12-01",
  to: "2026-12-05",
  currency: "VND",
  overdue: { amount: 263_145_000, items: 9, customers: 4 },
  dueSoon: { amount: 1_250_000_000, items: 3, customers: 2, days: 7 },
  open: { amount: 242_700_000, items: 12, customers: 5 },
  overdueReceivable: { amount: 85_700_000, items: 5, customers: 3 },
  aging: {
    notYetDue: 100_000_000,
    overdue1To30: 50_000_000,
    overdue31To60: 25_000_000,
    overdue61To90: 10_000_000,
    overdueOver90: 5_000_000,
  },
  unmatched: { amount: 53_100_000, count: 2 },
  received: { amount: 41_200_000, count: 3 },
  receivedByDay: [
    { date: "2026-12-01", amount: 0, count: 0 },
    { date: "2026-12-03", amount: 41_200_000, count: 1 },
  ],
  revenue: { amountExcludingTax: 38_148_148, count: 2 },
  einvoices: {
    issued: 4,
    stuck: 1,
    stuckSince: "2026-12-05T02:30:00Z",
    rejected: 2,
    lateToIssue: 3,
    signatureInvalid: 1,
  },
  vehicleCost: { amount: 8_900_000, trips: 4 },
};

export const INSTALLMENT_ROW = {
  id: "i-1",
  customerId: "c-1",
  customerName: "Công ty TNHH Lẩu Thái Phố",
  contractId: "k-1",
  contractNumber: "HD-2026-0377",
  orderId: "o-1",
  orderNumber: "SO-20261102-000014",
  name: "Đợt 2 · sau giao",
  milestone: "AFTER_DELIVERY",
  status: "DUE",
  amount: 30_833_000,
  outstanding: 30_833_000,
  dueDate: "2026-10-03",
  daysOverdue: 63,
  blocksHandover: false,
};

export const RECEIVABLE_ROW = {
  customerId: "c-1",
  customerCode: "0318800259",
  customerName: "Công ty TNHH Lẩu Thái Phố",
  currency: "VND",
  receivable: 50_000_000,
  notYetDue: 7_000_000,
  overdue1To30: 30_000_000,
  overdue31To60: 15_000_000,
  overdue61To90: 3_000_000,
  overdueOver90: 2_000_000,
  exposure: 60_000_000,
  creditLimit: 120_000_000,
};

export type Handler = (params: unknown) => unknown;
export type Routes = Record<string, Handler>;

/** Giả lập `api.get` theo URL; `/identity/me/permissions` trả đúng quyền truyền vào. Trả spy để đọc tham số đã gửi. */
export function mockFinanceApi(grants: PermissionCode[], routes: Routes) {
  const get = vi.spyOn(api, "get").mockImplementation(async (url: string, config?: unknown) => {
    if (url === "/identity/me/permissions")
      return { data: { roles: [], permissions: grants, dataScope: "ALL" } };
    const handler = routes[url];
    if (!handler) throw new Error(`Không có mock cho GET ${url}`);
    const params = (config as { params?: unknown } | undefined)?.params;
    return { data: await handler(params) };
  });
  return {
    get,
    /** Tham số của các lần gọi tới `url` (URLSearchParams → object). */
    calls: (url: string) =>
      get.mock.calls
        .filter(([target]) => target === url)
        .map(([, config]) => {
          const params = (config as { params?: unknown } | undefined)?.params;
          if (params instanceof URLSearchParams) return Object.fromEntries(params);
          // Các báo cáo doanh số có sẵn truyền `params` là object thường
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
