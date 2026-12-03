/** Dòng "Mở nhanh" dưới lưới việc (và trong trạng thái "đã xử lý hết"): 3–4 danh sách thường dùng của mỗi bộ. */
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
  CUSTOMER_PERMISSIONS,
  GOODS_RECEIPT_PERMISSIONS,
  PAYMENT_REFUND_PERMISSIONS,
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
  /** Quyền đọc danh sách đích — thiếu thì link ẩn (UI-only, BE kiểm lại). */
  permission: PermissionCode;
}

const L = WORK_QUEUE_LABELS.quickLinks;

const link = (key: keyof typeof L, href: string, permission: PermissionCode): WorkQuickLink => ({
  key,
  label: L[key],
  href,
  permission,
});

const QUOTES = link("quotes", ADMIN_ROUTES.quotes.list, QUOTE_PERMISSIONS.read);
const CHAT = link("chat", ADMIN_ROUTES.chat.list, CHAT_PERMISSIONS.read);
const INSTALLMENTS = link(
  "installments",
  PAYMENT_ROUTES.installments.list,
  PAYMENT_INSTALLMENT_PERMISSIONS.read,
);

export const WORK_QUICK_LINKS: Record<WorkHomeProfile, readonly WorkQuickLink[]> = {
  sales: [
    QUOTES,
    link("contracts", CONTRACT_ESIGN_PATHS.route, SALES_CONTRACT_PERMISSIONS.read),
    link("orders", ADMIN_ROUTES.orders.list, ORDER_PERMISSIONS.read),
    CHAT,
  ],
  "sales-lead": [
    QUOTES,
    link("customers", ADMIN_ROUTES.customers.list, CUSTOMER_PERMISSIONS.read),
    CHAT,
    link("orderProgress", ADMIN_ROUTES.orderProgress, PRODUCTION_SCHEDULE_PERMISSIONS.read),
  ],
  finance: [
    INSTALLMENTS,
    link("bankTransactions", BANK_TRANSACTION_ROUTES.list, BANK_TRANSACTION_PERMISSIONS.read),
    link("einvoices", EINVOICE_ROUTES.list, EINVOICE_PERMISSIONS.read),
    link("refunds", PAYMENT_ROUTES.refunds.list, PAYMENT_REFUND_PERMISSIONS.read),
  ],
  operations: [
    link("receipts", ADMIN_ROUTES.receipts.list, GOODS_RECEIPT_PERMISSIONS.read),
    link("shipments", ADMIN_ROUTES.shipments.list, SHIPMENT_PERMISSIONS.read),
    link("loads", ADMIN_ROUTES.loads.list, SHIPMENT_PERMISSIONS.read),
    link("productionOrders", ADMIN_ROUTES.productionOrders.list, PRODUCTION_ORDER_PERMISSIONS.read),
  ],
};
