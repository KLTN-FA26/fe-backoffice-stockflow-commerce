/**
 * Bố cục "Kiểu C" của "Việc của bạn": mỗi hàng việc thuộc ĐÚNG một phân hệ (thẻ) và một mức (quá hạn / cần làm / chờ
 * người khác), khai tường minh theo mã hàng của từng bộ — không suy từ nhãn. Chỉ là cách trình bày: hàng nào được đếm,
 * đếm bằng tham số gì và mở danh sách nào vẫn là `work-queues-*.ts`.
 */
import {
  Banknote,
  Boxes,
  Calculator,
  Factory,
  FilePen,
  FileSignature,
  MessagesSquare,
  Package,
  PackageOpen,
  ReceiptText,
  ShieldCheck,
  Truck,
  Undo2,
  UsersRound,
} from "lucide-react";

import { WORK_QUEUE_LABELS } from "@/constants/dashboard";

import type { WorkHomeProfile } from "./work-queues";
import type { LucideIcon } from "lucide-react";

export type WorkKind = "overdue" | "todo" | "waiting";

export type WorkAreaKey = keyof typeof WORK_QUEUE_LABELS.areas;

export interface WorkAreaDef {
  key: WorkAreaKey;
  title: string;
  icon: LucideIcon;
}

export interface WorkPlacement {
  area: WorkAreaKey;
  kind: WorkKind;
  /** Hàng là tập con của hàng này (vd đợt quá hạn ⊂ đợt đến hạn): không cộng lại vào tổng. */
  partOf?: string;
  /**
   * Nhãn của hàng đã nói "quá hạn" → không thêm thẻ / chữ "quá hạn" lần nữa (không lặp từ; tên truy cập nói đúng một
   * lần). Khai tường minh theo hàng, không dò chữ trong nhãn.
   */
  labelSaysOverdue?: boolean;
}

const A = WORK_QUEUE_LABELS.areas;

/** Thứ tự gốc của phân hệ (theo luồng nghiệp vụ) — giữ nguyên trong cùng một mức ưu tiên. */
export const WORK_AREAS: readonly WorkAreaDef[] = [
  { key: "chat", title: A.chat, icon: MessagesSquare },
  { key: "collections", title: A.collections, icon: Banknote },
  { key: "credit", title: A.credit, icon: ShieldCheck },
  { key: "quotes", title: A.quotes, icon: FilePen },
  { key: "costing", title: A.costing, icon: Calculator },
  { key: "contracts", title: A.contracts, icon: FileSignature },
  { key: "afterSales", title: A.afterSales, icon: Undo2 },
  { key: "invoices", title: A.invoices, icon: ReceiptText },
  { key: "customers", title: A.customers, icon: UsersRound },
  { key: "products", title: A.products, icon: Package },
  { key: "receiving", title: A.receiving, icon: PackageOpen },
  { key: "stock", title: A.stock, icon: Boxes },
  { key: "dispatch", title: A.dispatch, icon: Truck },
  { key: "production", title: A.production, icon: Factory },
];

const at = (area: WorkAreaKey, kind: WorkKind = "todo"): WorkPlacement => ({ area, kind });
/** Hàng quá hạn mà nhãn đã có chữ "quá hạn"; `partOf` khi là tập con của hàng cha. */
const late = (area: WorkAreaKey, partOf?: string): WorkPlacement => ({
  area,
  kind: "overdue",
  labelSaysOverdue: true,
  ...(partOf ? { partOf } : {}),
});

/** Phân hệ + mức của từng hàng, theo bộ (cùng mã hàng có thể khác mức giữa hai bộ). */
export const WORK_PLACEMENTS: Record<WorkHomeProfile, Readonly<Record<string, WorkPlacement>>> = {
  sales: {
    "awaiting-reply": at("chat"),
    "internal-questions": at("chat"),
    "assigned-leads": at("chat"),
    "designs-to-review": at("quotes"),
    "project-ready": at("quotes"),
    "project-waiting-design": at("quotes", "waiting"),
    "pricing-costed": at("quotes"),
    "pricing-returned": at("quotes"),
    "quote-changes-requested": at("quotes"),
    "quote-accepted": at("quotes"),
    "quote-unanswered": at("quotes", "waiting"),
    "quote-expiring": at("quotes"),
    "orders-draft": at("contracts"),
    // Hợp đồng nháp bị từ chối điều khoản thì đơn cũng còn nháp: đã nằm trong số trên
    "contract-draft-rejected": { ...at("contracts"), partOf: "orders-draft" },
    "contract-awaiting-customer": at("contracts", "waiting"),
    "contract-awaiting-company": at("contracts", "waiting"),
    "samples-awaiting-customer": at("contracts", "waiting"),
    "orders-with-delay-alert": at("contracts"),
    "cancellations-pending": at("afterSales"),
    "deliveries-to-decide": at("afterSales"),
    "deliveries-overdue": late("afterSales", "deliveries-to-decide"),
    "shortfalls-to-choose": at("afterSales"),
    "shortfalls-to-execute": at("afterSales"),
    "returns-open": at("afterSales"),
    "installments-owing": at("collections"),
    "installments-overdue": late("collections", "installments-owing"),
    "invoices-buyer-incomplete": at("invoices"),
    "invoices-email-missing": at("invoices"),
  },
  "sales-lead": {
    "price-review-pending": at("quotes"),
    "cost-sheets-expiring": at("costing", "waiting"),
    "terms-review-pending": at("contracts"),
    "company-signature-pending": at("contracts"),
    "orders-at-risk": at("contracts"),
    "customers-need-assignment": at("customers"),
    "customers-unassigned": at("customers"),
    "new-leads": at("customers"),
    "owner-change-requests": at("customers"),
    "chats-overdue": late("chat"),
    "chats-unassigned": at("chat"),
    "chats-escalated": at("chat"),
    "internal-questions": at("chat"),
  },
  finance: {
    "internal-questions": at("chat"),
    "bank-received": at("collections"),
    "bank-needs-review": at("collections"),
    "installments-owing": at("collections"),
    "installments-overdue": late("collections", "installments-owing"),
    "contract-credit-reviews": at("credit"),
    "credit-holds": at("credit"),
    "credit-requests-pending": at("credit"),
    "payment-schedules-awaiting": at("credit"),
    "pricing-awaiting-cost": at("costing"),
    "pricing-cost-overdue": late("costing", "pricing-awaiting-cost"),
    "cost-sheets-expiring": at("costing"),
    "invoices-draft": at("invoices"),
    "invoices-rejected": at("invoices"),
    "invoices-submitting": at("invoices", "waiting"),
    "invoices-buyer-incomplete": at("invoices", "waiting"),
    "refunds-outstanding": at("afterSales"),
    "redelivery-refunds-owed": at("afterSales"),
    "returns-settlement-pending": at("afterSales"),
    "returns-vat-adjustment": at("afterSales"),
    "redelivery-fees-pending": at("afterSales"),
    "address-surcharges-pending": at("afterSales"),
  },
  operations: {
    // Ô của bố cục cũ (L-12, `RoleKpis`) mà người dùng "Tất cả chức năng" vẫn giữ quyền — không mất khi đổi sang thẻ việc
    "awaiting-reply": at("chat"),
    "quote-requests-open": at("quotes"),
    "quote-expiring": at("quotes"),
    "installments-owing": at("collections"),
    "installments-overdue": late("collections", "installments-owing"),
    "credit-holds": at("credit"),
    "receipts-draft": at("receiving"),
    "return-receipts-draft": at("receiving"),
    "adjustments-pending": at("stock"),
    "batches-releasable": at("dispatch"),
    "shipments-ready": at("dispatch"),
    "loads-planned": at("dispatch"),
    "loads-assigned": at("dispatch"),
    "po-needed": at("production"),
    "production-drafts": at("production"),
    "sample-needs-media": at("production"),
    "sample-needs-round": at("production"),
    "sample-reprint": at("production"),
    "sample-awaiting-customer": at("production", "waiting"),
    "design-review-rounds": at("production"),
    "pricing-awaiting-route": at("production"),
    "pricing-route-overdue": late("production", "pricing-awaiting-route"),
    "orders-awaiting-warehouse": at("production"),
    "plate-sets-expiring": at("production"),
  },
};
