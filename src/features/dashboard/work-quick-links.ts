/**
 * Dòng "Mở nhanh" dưới lưới việc (và trong trạng thái "đã xử lý hết"): 3–5 danh sách thường dùng của mỗi bộ; link ẩn
 * khi người xem thiếu quyền trang đích, nên mỗi vai trò thường thấy 3–4.
 */
import { ADMIN_ROUTES, CHAT_PERMISSIONS, ORDER_PERMISSIONS, QUOTE_PERMISSIONS } from "@/constants";
import {
  BANK_TRANSACTION_PERMISSIONS,
  BANK_TRANSACTION_ROUTES,
} from "@/constants/bank-transaction";
import { CONTRACT_ESIGN_PATHS } from "@/constants/contract-esign";
import { WORK_QUEUE_LABELS } from "@/constants/dashboard";
import { EINVOICE_PERMISSIONS, EINVOICE_ROUTES } from "@/constants/einvoice";
import { PAYMENT_INSTALLMENT_PERMISSIONS, PAYMENT_ROUTES } from "@/constants/payment";
import {
  COST_REQUEST_PERMISSIONS,
  CUSTOMER_PERMISSIONS,
  GOODS_RECEIPT_PERMISSIONS,
  MARGIN_REPORT_PERMISSIONS,
  PAYMENT_REFUND_PERMISSIONS,
  PLATE_SET_PERMISSIONS,
  PRODUCTION_ORDER_PERMISSIONS,
  PRODUCTION_SCHEDULE_PERMISSIONS,
  SALES_CONTRACT_PERMISSIONS,
  SHIPMENT_PERMISSIONS,
} from "@/constants/permissions";

import type { PermissionCode } from "@/lib/auth";
import type { WorkHomeProfile } from "./work-queues";

export interface WorkQuickLink {
  key: string;
  label: string;
  href: string;
  /**
   * Mọi mã trang đích cần: quyền mở trang (cổng `PermissionBoundary` của trang) + quyền đọc danh sách. Thiếu mã nào thì link
   * ẩn — trang chủ không dẫn tới trang 403 (vòng kiểm 3, P1: "Mở nhanh: Đơn sản xuất" chỉ kiểm READ, trang cần VIEW_PAGE).
   * UI-only, BE kiểm lại.
   */
  permissions: readonly PermissionCode[];
}

const L = WORK_QUEUE_LABELS.quickLinks;

const link = (
  key: keyof typeof L,
  href: string,
  ...permissions: readonly PermissionCode[]
): WorkQuickLink => ({ key, label: L[key], href, permissions });

/** Danh sách có cổng VIEW_PAGE: link cần cả mở trang lẫn đọc. */
const page = (
  key: keyof typeof L,
  href: string,
  codes: { viewPage: PermissionCode; read: PermissionCode },
) => link(key, href, codes.viewPage, codes.read);

const QUOTES = page("quotes", ADMIN_ROUTES.quotes.list, QUOTE_PERMISSIONS);
const CHAT = page("chat", ADMIN_ROUTES.chat.list, CHAT_PERMISSIONS);
const INSTALLMENTS = page(
  "installments",
  PAYMENT_ROUTES.installments.list,
  PAYMENT_INSTALLMENT_PERMISSIONS,
);

export const WORK_QUICK_LINKS: Record<WorkHomeProfile, readonly WorkQuickLink[]> = {
  sales: [
    QUOTES,
    // Hợp đồng không có VIEW_PAGE ở BE — trang mở bằng READ
    link("contracts", CONTRACT_ESIGN_PATHS.route, SALES_CONTRACT_PERMISSIONS.read),
    page("orders", ADMIN_ROUTES.orders.list, ORDER_PERMISSIONS),
    CHAT,
  ],
  "sales-lead": [
    QUOTES,
    page("customers", ADMIN_ROUTES.customers.list, CUSTOMER_PERMISSIONS),
    CHAT,
    page("orderProgress", ADMIN_ROUTES.orderProgress, PRODUCTION_SCHEDULE_PERMISSIONS),
    page("marginReport", ADMIN_ROUTES.reports.margins, MARGIN_REPORT_PERMISSIONS),
  ],
  finance: [
    INSTALLMENTS,
    page("bankTransactions", BANK_TRANSACTION_ROUTES.list, BANK_TRANSACTION_PERMISSIONS),
    page("einvoices", EINVOICE_ROUTES.list, EINVOICE_PERMISSIONS),
    page("refunds", PAYMENT_ROUTES.refunds.list, PAYMENT_REFUND_PERMISSIONS),
    // "Chờ giá vốn" không có VIEW_PAGE ở BE — trang mở bằng READ
    link("costRequests", ADMIN_ROUTES.costRequests.list, COST_REQUEST_PERMISSIONS.read),
  ],
  operations: [
    page("receipts", ADMIN_ROUTES.receipts.list, GOODS_RECEIPT_PERMISSIONS),
    page("shipments", ADMIN_ROUTES.shipments.list, SHIPMENT_PERMISSIONS),
    page("loads", ADMIN_ROUTES.loads.list, SHIPMENT_PERMISSIONS),
    page("productionOrders", ADMIN_ROUTES.productionOrders.list, PRODUCTION_ORDER_PERMISSIONS),
    page("plateSets", ADMIN_ROUTES.plateSets.list, PLATE_SET_PERMISSIONS),
  ],
};
