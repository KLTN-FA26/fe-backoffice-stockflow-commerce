import { describe, expect, it } from "vitest";

import { ADMIN_ROUTES } from "@/constants";
import { BANK_TRANSACTION_ROUTES } from "@/constants/bank-transaction";
import { CREDIT_REQUEST_ROUTES } from "@/constants/credit-request";
import { EINVOICE_ROUTES } from "@/constants/einvoice";
import { PAYMENT_LABELS } from "@/constants/labels-payment";
import { PAYMENT_ROUTES } from "@/constants/payment";
import { REPORTING_FINANCE_PERMISSIONS } from "@/constants/permissions";
import { mockGrantsOf } from "@/lib/api/mock-user-grants";
import { NAV_GROUPS, visibleNavGroups } from "@/components/backoffice/BackofficeShell";

import type { NavItem } from "@/components/backoffice/BackofficeShell";

/** Quyền thanh toán của một tài khoản demo — lọc theo resource `payment-*`. */
const paymentCodes = (userId: string) =>
  [...mockGrantsOf(userId)].filter((code) => code.startsWith("payment-")).sort();

describe("payment grants of the demo accounts match the BE seed (V20261108002400, V20261108003000)", () => {
  it("accountant: view installments; record + void + export receipts; record + void refunds; bank transactions", () => {
    expect(paymentCodes("USER-ACC-01")).toEqual(
      [
        // V20270103000100: giao dịch ngân hàng SePay — Kế toán đọc, gán, bỏ qua
        "payment-bank-transactions:READ",
        "payment-bank-transactions:UPDATE",
        "payment-bank-transactions:VIEW_PAGE",
        "payment-installments:READ",
        "payment-installments:VIEW_PAGE",
        "payment-receipts:CREATE",
        "payment-receipts:EXPORT",
        "payment-receipts:READ",
        "payment-receipts:UPDATE",
        "payment-receipts:VIEW_PAGE",
        "payment-refunds:CREATE",
        "payment-refunds:READ",
        "payment-refunds:UPDATE",
        "payment-refunds:VIEW_PAGE",
      ].sort(),
    );
  });

  it("sales: installments and refunds read-only, no receipts", () => {
    for (const id of ["USER-SALE-01", "USER-SALE-02", "USER-SALE-03"])
      expect(paymentCodes(id)).toEqual(
        [
          "payment-installments:READ",
          "payment-installments:VIEW_PAGE",
          "payment-refunds:READ",
          "payment-refunds:VIEW_PAGE",
        ].sort(),
      );
  });

  it("warehouse, procurement, QC and planner accounts get nothing", () => {
    for (const id of ["USER-WH-01", "USER-PROC-01", "USER-QC-01", "USER-PLAN-01"])
      expect(paymentCodes(id)).toEqual([]);
  });
});

describe("sidebar group 'Thanh toán & hoá đơn'", () => {
  const visibleFor = (userId: string) => {
    const grants = mockGrantsOf(userId);
    const canSee = (item: NavItem) => !item.permission || grants.has(item.permission);
    return visibleNavGroups(canSee).find((group) => group.title === PAYMENT_LABELS.navGroup);
  };

  it("lists installments, receipts, refunds and e-invoices for the accountant (docs 15, 21)", () => {
    expect(visibleFor("USER-ACC-01")?.items.map((item) => item.href)).toEqual([
      PAYMENT_ROUTES.installments.list,
      PAYMENT_ROUTES.receipts.list,
      // V20270103000100: giao dịch ngân hàng SePay (Kế toán)
      BANK_TRANSACTION_ROUTES.list,
      // BO-UX-37: công nợ theo khách (`reporting-receivables`, seed V20261126000100)
      PAYMENT_ROUTES.receivables,
      // Đơn treo vì tín dụng — Kế toán duyệt (docs 15 §4.3 bước 10)
      ADMIN_ROUTES.orders.creditHolds,
      PAYMENT_ROUTES.refunds.list,
      // D58 §2.L: phí giao lại phải hoàn (VIEW_PAGE hoàn tiền + sales-orders:READ)
      PAYMENT_ROUTES.redeliveryRefunds,
      // HOP-DONG-API-L6 D, E: Kế toán nhập phí giao lại / phụ phí đổi địa chỉ
      PAYMENT_ROUTES.redeliveryFees,
      PAYMENT_ROUTES.addressSurcharges,
      EINVOICE_ROUTES.list,
      EINVOICE_ROUTES.register,
      // Kế toán đọc cấu hình hoá đơn (seed V20261120000300: einvoice-settings READ)
      EINVOICE_ROUTES.settings,
      // Thuế suất GTGT theo kỳ (chủ dự án 21/12/2026, `sales-tax-rate-periods:VIEW_PAGE`)
      EINVOICE_ROUTES.taxRates,
      // Màn tài chính (`reporting-finance`): Tổng quan tài chính, Thanh toán theo hợp đồng
      ADMIN_ROUTES.reports.finance,
      ADMIN_ROUTES.reports.contractPayments,
    ]);
  });

  it("shows sales installments, refunds and the credit hold queue (read only); hides the group from accounts without payment permissions", () => {
    expect(visibleFor("USER-SALE-01")?.items.map((item) => item.href)).toEqual([
      PAYMENT_ROUTES.installments.list,
      PAYMENT_ROUTES.receivables,
      // Sale xem hàng đợi đơn treo công nợ (sales-order-credit-holds:VIEW_PAGE), chỉ Kế toán duyệt
      ADMIN_ROUTES.orders.creditHolds,
      // Seed BE (mock-role-seed-grants): SALES_STAFF giữ customer-credit-requests VIEW_PAGE — Sale ghi ý kiến đề nghị hạn mức
      CREDIT_REQUEST_ROUTES.list,
      PAYMENT_ROUTES.refunds.list,
      PAYMENT_ROUTES.redeliveryRefunds,
      // V20270130000100 (§B2, QUYET-DINH F5): Sale đọc hoá đơn của khách mình; bảng kê toàn công ty gate EXPORT (§E1)
      EINVOICE_ROUTES.list,
    ]);
    expect(visibleFor("USER-WH-01")).toBeUndefined();
  });

  it("finance overview (`reporting-finance`): the accountant, the Sales Manager (V20270325000400) and the admin, never Sales staff", () => {
    for (const id of ["USER-SALE-01", "USER-SALE-02", "USER-SALE-03"]) {
      for (const code of Object.values(REPORTING_FINANCE_PERMISSIONS))
        expect(mockGrantsOf(id).has(code)).toBe(false);
      // Sales keep their receivables screen
      expect(visibleFor(id)?.items.map((item) => item.href)).toContain(PAYMENT_ROUTES.receivables);
    }
    for (const id of ["USER-ACC-01", "USER-SM-01", "USER-ADMIN-01"])
      for (const code of Object.values(REPORTING_FINANCE_PERMISSIONS))
        expect(mockGrantsOf(id).has(code)).toBe(true);
  });

  it("the receivables page is gated by the BE report's own resource, not by the installments'", () => {
    const group = NAV_GROUPS.find((g) => g.title === PAYMENT_LABELS.navGroup);
    const receivables = group?.items.find((item) => item.href === PAYMENT_ROUTES.receivables);
    expect(receivables?.permission).toBe("reporting-receivables:VIEW_PAGE");
  });

  it("every item is gated by a permission code (never a role name): VIEW_PAGE, except the job-scoped entries", () => {
    const group = NAV_GROUPS.find((g) => g.title === PAYMENT_LABELS.navGroup);
    const gateOf = (href: string) => group?.items.find((item) => item.href === href)?.permission;
    // BE `einvoice-settings` declares no VIEW_PAGE action (READ, UPDATE only): its page opens on READ
    expect(gateOf(EINVOICE_ROUTES.settings)).toBe("einvoice-settings:READ");
    // HOP-DONG-API-1 §E1: the company-wide register is the exporter's work (Sale reads invoices, not the register)
    expect(gateOf(EINVOICE_ROUTES.register)).toBe("einvoices:EXPORT");
    // §E1/§E4: the default payment schedule queue belongs to whoever approves schedules
    expect(gateOf(ADMIN_ROUTES.paymentSchedules)).toBe("customer-payment-schedules:APPROVE");
    // HOP-DONG-API-L6 D, E: the fee entry resources declare no VIEW_PAGE (READ, CREATE only): their pages open on READ
    expect(gateOf(PAYMENT_ROUTES.redeliveryFees)).toBe("sales-redelivery-fees:READ");
    expect(gateOf(PAYMENT_ROUTES.addressSurcharges)).toBe("sales-address-change-fees:READ");
    const special = new Set<string>([
      EINVOICE_ROUTES.settings,
      EINVOICE_ROUTES.register,
      ADMIN_ROUTES.paymentSchedules,
      PAYMENT_ROUTES.redeliveryFees,
      PAYMENT_ROUTES.addressSurcharges,
    ]);
    const pageGates = group?.items.filter((item) => !special.has(item.href));
    expect(pageGates?.every((item) => item.permission?.endsWith(":VIEW_PAGE"))).toBe(true);
  });
});
