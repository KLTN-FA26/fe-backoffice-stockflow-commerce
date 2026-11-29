/**
 * Hàng việc của trang "Việc của bạn" theo hồ sơ công việc (HOP-DONG-API-1 §E2, KE-HOACH §2.3, §3.3, §4.3). Mỗi hàng là
 * MỘT lệnh đếm BE; link của hàng mở danh sách với **đúng tên và giá trị** các tham số BE của lệnh đếm (quy ước chung
 * của đợt 1 — số trên ô bằng số dòng danh sách, C-Q "count equals list"). Ngoại lệ ghi rõ ở `linkParams`: chat dùng
 * khoá URL riêng của hộp thư (§E2), hàng chờ công nợ mở đúng tab của trang.
 *
 * Giá trị trạng thái là enum BE (chép nguyên văn từ §E2 / §C). Quyền của hàng là UI-only — BE kiểm lại mọi lệnh.
 */
import {
  ADMIN_ROUTES,
  CHAT_PERMISSIONS,
  CANCELLATION_REQUEST_PERMISSIONS,
  CREDIT_HOLD_PERMISSIONS,
  DESIGN_QUOTE_REQUEST_PERMISSIONS,
  ORDER_PERMISSIONS,
  PRODUCT_PERMISSIONS,
  PRODUCTION_SCHEDULE_PERMISSIONS,
  QUOTE_PERMISSIONS,
  QUOTE_PRICE_APPROVAL_PERMISSIONS,
} from "@/constants";
import {
  BANK_TRANSACTION_PERMISSIONS,
  BANK_TRANSACTION_ROUTES,
} from "@/constants/bank-transaction";
import { CONTRACT_ESIGN_PATHS, CONTRACT_ESIGN_PERMISSIONS } from "@/constants/contract-esign";
import { CREDIT_REQUEST_PERMISSIONS, CREDIT_REQUEST_ROUTES } from "@/constants/credit-request";
import { WORK_QUEUE_API as API, WORK_QUEUE_LABELS, WORK_QUEUE_LIMITS } from "@/constants/dashboard";
import { EINVOICE_PERMISSIONS, EINVOICE_ROUTES } from "@/constants/einvoice";
import {
  PAYMENT_INSTALLMENT_PERMISSIONS,
  PAYMENT_RECEIPT_PERMISSIONS,
  PAYMENT_ROUTES,
} from "@/constants/payment";
import {
  PAYMENT_REFUND_PERMISSIONS,
  PAYMENT_SCHEDULE_PERMISSIONS,
  SALES_CONTRACT_PERMISSIONS,
} from "@/constants/permissions";
import { RETURN_ROUTES, RMA_PERMISSIONS, RMA_RESOLUTION_PERMISSIONS } from "@/constants/returns";
import {
  OWNER_CHANGE_REQUEST_PERMISSIONS,
  SALES_LEAD_PERMISSIONS,
  SALES_OWNER_PERMISSIONS,
  SALES_ROUTES,
} from "@/constants/sales-owner";

import { addDays } from "@/lib/date-range";

import type { PermissionCode } from "@/lib/auth";
import type { WorkProfileKey } from "@/components/backoffice/work-profiles";

const R = WORK_QUEUE_LABELS.rows;
const C = WORK_QUEUE_LABELS.cards;

/** Trường đọc số đếm: trang cỡ 1 (`totalElements`), G-1 (`rows.totalElements` / `orderCount`), Q-7 (`count`). */
export type WorkQueueCountField = "totalElements" | "rows.totalElements" | "orderCount" | "count";

export interface WorkQueueRow {
  key: string;
  label: string;
  /** Mọi mã phải có (quyền của endpoint + mã §E2 của hàng). Thiếu → hàng ẩn. */
  permissions: readonly PermissionCode[];
  /** Endpoint BE đếm. */
  path: string;
  /** Tham số BE (không gồm `page` / `size`) — cũng là query của link, trừ khi có `linkParams`. */
  params: Readonly<Record<string, string>>;
  field: WorkQueueCountField;
  /** Danh sách hàng mở. */
  route: string;
  /** Khoá URL riêng của màn đích khi khác tham số BE (chat §E2, tab hàng chờ công nợ). */
  linkParams?: Readonly<Record<string, string>>;
}

export interface WorkQueueCardDef {
  key: string;
  title: string;
  rows: readonly WorkQueueRow[];
}

/** Link của hàng: route + đúng tham số BE (hoặc khoá URL riêng đã khai). */
export function workQueueHref(row: WorkQueueRow): string {
  const query = new URLSearchParams({ ...(row.linkParams ?? row.params) }).toString();
  return query ? `${row.route}?${query}` : row.route;
}

/** Tham số gửi BE: endpoint đếm riêng (Q-7) không phân trang; còn lại một trang cỡ 1. */
export function workQueueRequestParams(row: WorkQueueRow): Record<string, string> {
  return row.field === "count" ? { ...row.params } : { page: "0", size: "1", ...row.params };
}

const MINE = { responsibleToMe: "true" } as const;

function row(
  key: string,
  label: string,
  permissions: readonly PermissionCode[],
  path: string,
  params: Readonly<Record<string, string>>,
  route: string,
  extra: Partial<Pick<WorkQueueRow, "field" | "linkParams">> = {},
): WorkQueueRow {
  return {
    key,
    label,
    permissions,
    path,
    params,
    route,
    field: extra.field ?? "totalElements",
    ...extra,
  };
}

/** Thẻ của hồ sơ Kinh doanh — mọi hàng "của tôi" = khách mình phụ trách hoặc đang lo thay hôm nay (QUYET-DINH B4). */
function salesCards(today: string): WorkQueueCardDef[] {
  const dqr = [DESIGN_QUOTE_REQUEST_PERMISSIONS.read];
  const quotes = [QUOTE_PERMISSIONS.read];
  const contracts = [SALES_CONTRACT_PERMISSIONS.read];
  const progress = [PRODUCTION_SCHEDULE_PERMISSIONS.read];
  const installments = [PAYMENT_INSTALLMENT_PERMISSIONS.read];
  const invoices = [EINVOICE_PERMISSIONS.read];
  return [
    {
      key: "waiting-customers",
      title: C.waitingCustomers,
      rows: [
        // C-1: đếm hội thoại (không đếm tin) có tin khách chưa đọc, của khách mình lo; hộp thư dùng khoá URL riêng
        row(
          "unread-conversations",
          R.unreadConversations,
          [CHAT_PERMISSIONS.read],
          API.chatConversations,
          { mine: "true", unread: "true" },
          ADMIN_ROUTES.chat.list,
          { linkParams: { scope: "mine", unread: "1" } },
        ),
      ],
    },
    {
      key: "leads-to-contact",
      title: C.leadsToContact,
      rows: [
        row(
          "assigned-leads",
          R.assignedLeads,
          [SALES_LEAD_PERMISSIONS.read],
          API.leads,
          {
            status: "ASSIGNED",
          },
          SALES_ROUTES.leads,
        ),
      ],
    },
    {
      key: "quote-requests",
      title: C.quoteRequests,
      rows: [
        row(
          "single-ready",
          R.singleReady,
          dqr,
          API.designQuoteRequests,
          {
            status: "OPEN",
            ready: "true",
            ...MINE,
          },
          ADMIN_ROUTES.designQuoteRequests.list,
        ),
        row(
          "project-ready",
          R.projectReady,
          dqr,
          API.projectQuoteRequests,
          {
            status: "OPEN",
            ready: "true",
            ...MINE,
          },
          ADMIN_ROUTES.designProjectQuoteRequests.list,
        ),
        row(
          "single-waiting-design",
          R.singleWaitingDesign,
          dqr,
          API.designQuoteRequests,
          {
            status: "OPEN",
            ready: "false",
            ...MINE,
          },
          ADMIN_ROUTES.designQuoteRequests.list,
        ),
        row(
          "project-waiting-design",
          R.projectWaitingDesign,
          dqr,
          API.projectQuoteRequests,
          {
            status: "OPEN",
            ready: "false",
            ...MINE,
          },
          ADMIN_ROUTES.designProjectQuoteRequests.list,
        ),
      ],
    },
    {
      key: "quotes-to-continue",
      title: C.quotesToContinue,
      rows: [
        row(
          "quote-changes-requested",
          R.quoteChangesRequested,
          quotes,
          API.quotes,
          {
            status: "CHANGES_REQUESTED",
            ...MINE,
          },
          ADMIN_ROUTES.quotes.list,
        ),
        row(
          "quote-accepted",
          R.quoteAccepted,
          quotes,
          API.quotes,
          {
            status: "ACCEPTED",
            ...MINE,
          },
          ADMIN_ROUTES.quotes.list,
        ),
        // Q-1 `validUntilTo` thay cách quét 100 báo giá ở FE; mốc là ngày làm việc Việt Nam + 3
        row(
          "quote-expiring",
          R.quoteExpiring,
          quotes,
          API.quotes,
          {
            status: "SENT",
            validUntilTo: addDays(today, WORK_QUEUE_LIMITS.expiringWithinDays),
            ...MINE,
          },
          ADMIN_ROUTES.quotes.list,
        ),
      ],
    },
    {
      key: "contracts-to-follow",
      title: C.contractsToFollow,
      rows: [
        row(
          "contract-draft-rejected",
          R.contractDraftRejected,
          contracts,
          API.salesContracts,
          {
            status: "DRAFT",
            termsReview: "REJECTED",
            ...MINE,
          },
          CONTRACT_ESIGN_PATHS.route,
        ),
        row(
          "contract-awaiting-customer",
          R.contractAwaitingCustomer,
          contracts,
          API.salesContracts,
          {
            status: "SENT",
            ...MINE,
          },
          CONTRACT_ESIGN_PATHS.route,
        ),
        // "Khách đã ký" chưa phải ký xong: còn chờ công ty ký (KE-HOACH §2.3)
        row(
          "contract-awaiting-company",
          R.contractAwaitingCompany,
          contracts,
          API.salesContracts,
          {
            status: "CUSTOMER_SIGNED",
            ...MINE,
          },
          CONTRACT_ESIGN_PATHS.route,
        ),
      ],
    },
    {
      key: "samples-progress",
      title: C.samplesProgress,
      rows: [
        row(
          "samples-awaiting-customer",
          R.samplesAwaitingCustomer,
          progress,
          API.productionProgress,
          {
            view: "AWAITING_SAMPLE",
            ...MINE,
          },
          ADMIN_ROUTES.orderProgress,
          { field: "rows.totalElements" },
        ),
        // G-1 `orderCount`: một đơn nhiều đợt trễ chỉ đếm một lần
        row(
          "orders-with-delay-alert",
          R.ordersWithDelayAlert,
          progress,
          API.productionProgress,
          {
            view: "AT_RISK",
            ...MINE,
          },
          ADMIN_ROUTES.orderProgress,
          { field: "orderCount" },
        ),
      ],
    },
    {
      key: "after-sales",
      title: C.afterSales,
      rows: [
        row(
          "cancellations-pending",
          R.cancellationsPending,
          [CANCELLATION_REQUEST_PERMISSIONS.read],
          API.cancellationRequests,
          { status: "PENDING", ...MINE },
          ADMIN_ROUTES.orders.cancellationRequests,
        ),
        row(
          "deliveries-to-decide",
          R.deliveriesToDecide,
          [ORDER_PERMISSIONS.read],
          API.deliveryFailureCount,
          { status: "OPEN", ...MINE },
          ADMIN_ROUTES.orders.deliveryFailures,
          { field: "count" },
        ),
        row(
          "returns-open",
          R.returnsOpen,
          [RMA_PERMISSIONS.read],
          API.returns,
          {
            status: "REQUESTED,AWAITING_RETURN,RECEIVED,SETTLEMENT_PENDING",
            ...MINE,
          },
          RETURN_ROUTES.list,
        ),
      ],
    },
    {
      key: "collection-reminders",
      title: C.collectionReminders,
      rows: [
        row(
          "installments-owing",
          R.installmentsOwing,
          installments,
          API.installments,
          {
            owing: "true",
            ...MINE,
          },
          PAYMENT_ROUTES.installments.list,
        ),
        row(
          "installments-overdue",
          R.installmentsOverdue,
          installments,
          API.installments,
          {
            owing: "true",
            overdue: "true",
            ...MINE,
          },
          PAYMENT_ROUTES.installments.list,
        ),
        row(
          "invoices-buyer-incomplete",
          R.invoicesBuyerIncomplete,
          invoices,
          API.einvoices,
          {
            warning: "BUYER_PROFILE_INCOMPLETE",
            ...MINE,
          },
          EINVOICE_ROUTES.list,
        ),
        row(
          "invoices-email-missing",
          R.invoicesEmailMissing,
          invoices,
          API.einvoices,
          {
            warning: "BUYER_EMAIL_MISSING",
            ...MINE,
          },
          EINVOICE_ROUTES.list,
        ),
      ],
    },
  ];
}

/** Thẻ của hồ sơ Quản lý kinh doanh: việc chờ duyệt, phân công, chất lượng phục vụ, rủi ro giao. */
function salesLeadCards(): WorkQueueCardDef[] {
  const supervise = [CHAT_PERMISSIONS.read, CHAT_PERMISSIONS.superviseRead];
  const assign = [SALES_OWNER_PERMISSIONS.update];
  return [
    {
      key: "awaiting-approval",
      title: C.awaitingApproval,
      rows: [
        row(
          "price-review-pending",
          R.priceReviewPending,
          [QUOTE_PERMISSIONS.read, QUOTE_PRICE_APPROVAL_PERMISSIONS.approve],
          API.quotes,
          { priceReview: "PENDING" },
          ADMIN_ROUTES.quotes.list,
        ),
        row(
          "terms-review-pending",
          R.termsReviewPending,
          [SALES_CONTRACT_PERMISSIONS.read, CONTRACT_ESIGN_PERMISSIONS.terms],
          API.salesContracts,
          { termsReview: "PENDING" },
          CONTRACT_ESIGN_PATHS.route,
        ),
        row(
          "company-signature-pending",
          R.companySignaturePending,
          [SALES_CONTRACT_PERMISSIONS.read, CONTRACT_ESIGN_PERMISSIONS.signature],
          API.salesContracts,
          { status: "CUSTOMER_SIGNED" },
          CONTRACT_ESIGN_PATHS.route,
        ),
        row(
          "products-pending-approval",
          R.productsPendingApproval,
          [PRODUCT_PERMISSIONS.read, PRODUCT_PERMISSIONS.approve],
          API.products,
          { status: "PENDING_APPROVAL" },
          ADMIN_ROUTES.products.list,
          // Danh sách sản phẩm giữ lọc trạng thái ở khoá `productStatus` (nhãn FE) và gửi BE đúng
          // `status=PENDING_APPROVAL` (`PRODUCT_LIST_API_STATUS`) — cùng tập với số đếm
          { linkParams: { productStatus: "Pending Approval" } },
        ),
      ],
    },
    {
      key: "needs-assignment",
      title: C.needsAssignment,
      rows: [
        row(
          "customers-need-assignment",
          R.customersNeedAssignment,
          assign,
          API.customers,
          { salesOwnerState: "NEEDS_ASSIGNMENT" },
          ADMIN_ROUTES.customers.list,
        ),
        row(
          "customers-unassigned",
          R.customersUnassigned,
          assign,
          API.customers,
          { salesOwnerState: "UNASSIGNED" },
          ADMIN_ROUTES.customers.list,
        ),
        row(
          "new-leads",
          R.newLeads,
          [SALES_LEAD_PERMISSIONS.read],
          API.leads,
          { status: "NEW" },
          SALES_ROUTES.leads,
        ),
        row(
          "owner-change-requests",
          R.ownerChangeRequests,
          [OWNER_CHANGE_REQUEST_PERMISSIONS.read],
          API.ownerChangeRequests,
          { status: "PENDING" },
          SALES_ROUTES.ownerChangeRequests,
        ),
      ],
    },
    {
      key: "service-quality",
      title: C.serviceQuality,
      rows: [
        row(
          "chats-overdue",
          R.chatsOverdue,
          supervise,
          API.chatConversations,
          { overdue: "true" },
          ADMIN_ROUTES.chat.list,
        ),
        row(
          "chats-unassigned",
          R.chatsUnassigned,
          supervise,
          API.chatConversations,
          { unassigned: "true" },
          ADMIN_ROUTES.chat.list,
        ),
        row(
          "chats-escalated",
          R.chatsEscalated,
          supervise,
          API.chatConversations,
          { status: "ESCALATED" },
          ADMIN_ROUTES.chat.list,
        ),
      ],
    },
    {
      key: "orders-at-risk",
      title: C.ordersAtRisk,
      rows: [
        row(
          "orders-at-risk",
          R.ordersWithDelayAlert,
          [PRODUCTION_SCHEDULE_PERMISSIONS.read],
          API.productionProgress,
          { view: "AT_RISK" },
          ADMIN_ROUTES.orderProgress,
          { field: "orderCount" },
        ),
      ],
    },
  ];
}

/** Thẻ của hồ sơ Kế toán: tiền về, đợt cần thu, duyệt công nợ, hạn mức + lịch mặc định, hoá đơn, hoàn tiền. */
function financeCards(): WorkQueueCardDef[] {
  const bank = [BANK_TRANSACTION_PERMISSIONS.read];
  // Sales cũng đọc được đợt; hai hàng này là việc của người lập phiếu thu
  const collect = [PAYMENT_INSTALLMENT_PERMISSIONS.read, PAYMENT_RECEIPT_PERMISSIONS.create];
  // READ để gọi được hàng chờ, APPROVE để chỉ người duyệt thấy (Sale chỉ xem hàng chờ)
  const creditReview = [CREDIT_HOLD_PERMISSIONS.read, CREDIT_HOLD_PERMISSIONS.approve];
  const invoices = [EINVOICE_PERMISSIONS.read, EINVOICE_PERMISSIONS.update];
  const settle = [RMA_PERMISSIONS.read, RMA_RESOLUTION_PERMISSIONS.approve];
  return [
    {
      key: "unmatched-money",
      title: C.unmatchedMoney,
      rows: [
        row(
          "bank-received",
          R.bankReceived,
          bank,
          API.bankTransactions,
          { status: "RECEIVED" },
          BANK_TRANSACTION_ROUTES.list,
        ),
        row(
          "bank-needs-review",
          R.bankNeedsReview,
          bank,
          API.bankTransactions,
          { status: "NEEDS_REVIEW" },
          BANK_TRANSACTION_ROUTES.list,
        ),
      ],
    },
    {
      key: "installments-to-collect",
      title: C.installmentsToCollect,
      rows: [
        row(
          "installments-owing",
          R.installmentsOwing,
          collect,
          API.installments,
          { owing: "true" },
          PAYMENT_ROUTES.installments.list,
        ),
        row(
          "installments-overdue",
          R.installmentsOverdue,
          collect,
          API.installments,
          { owing: "true", overdue: "true" },
          PAYMENT_ROUTES.installments.list,
        ),
      ],
    },
    {
      key: "credit-review",
      title: C.creditReview,
      rows: [
        // Hai hàng chờ không có tham số lọc — link mở đúng tab của trang hàng chờ công nợ
        row(
          "contract-credit-reviews",
          R.contractCreditReviews,
          creditReview,
          API.contractCreditReviews,
          {},
          ADMIN_ROUTES.orders.creditHolds,
          { linkParams: { tab: "contracts" } },
        ),
        row(
          "credit-holds",
          R.creditHolds,
          creditReview,
          API.creditHolds,
          {},
          ADMIN_ROUTES.orders.creditHolds,
          { linkParams: { tab: "orders" } },
        ),
      ],
    },
    {
      key: "credit-and-schedules",
      title: C.creditAndSchedules,
      rows: [
        row(
          "credit-requests-pending",
          R.creditRequestsPending,
          [CREDIT_REQUEST_PERMISSIONS.read, CREDIT_REQUEST_PERMISSIONS.approve],
          API.creditRequests,
          { status: "PENDING_APPROVAL" },
          CREDIT_REQUEST_ROUTES.list,
        ),
        row(
          "payment-schedules-awaiting",
          R.paymentSchedulesAwaiting,
          [PAYMENT_SCHEDULE_PERMISSIONS.read, PAYMENT_SCHEDULE_PERMISSIONS.approve],
          API.paymentScheduleQueue,
          { awaitingApproval: "true" },
          ADMIN_ROUTES.paymentSchedules,
        ),
      ],
    },
    {
      key: "invoices-to-handle",
      title: C.invoicesToHandle,
      rows: [
        row(
          "invoices-draft",
          R.invoicesDraft,
          invoices,
          API.einvoices,
          { status: "DRAFT" },
          EINVOICE_ROUTES.list,
        ),
        row(
          "invoices-rejected",
          R.invoicesRejected,
          invoices,
          API.einvoices,
          { status: "REJECTED" },
          EINVOICE_ROUTES.list,
        ),
        // Đang gửi chưa rõ kết quả không phải thất bại (KE-HOACH §4.3) — hàng riêng
        row(
          "invoices-submitting",
          R.invoicesSubmitting,
          invoices,
          API.einvoices,
          { status: "SUBMITTING" },
          EINVOICE_ROUTES.list,
        ),
        row(
          "invoices-buyer-incomplete",
          R.invoicesBuyerIncomplete,
          invoices,
          API.einvoices,
          { warning: "BUYER_PROFILE_INCOMPLETE" },
          EINVOICE_ROUTES.list,
        ),
      ],
    },
    {
      key: "refunds-returns",
      title: C.refundsReturns,
      rows: [
        row(
          "refunds-outstanding",
          R.refundsOutstanding,
          [PAYMENT_REFUND_PERMISSIONS.read],
          API.refunds,
          { outstanding: "true" },
          PAYMENT_ROUTES.refunds.list,
        ),
        row(
          "returns-settlement-pending",
          R.returnsSettlementPending,
          settle,
          API.returns,
          { status: "SETTLEMENT_PENDING" },
          RETURN_ROUTES.list,
        ),
        row(
          "returns-vat-adjustment",
          R.returnsVatAdjustment,
          settle,
          API.returns,
          { vatAdjustment: "true" },
          RETURN_ROUTES.list,
        ),
      ],
    },
  ];
}

/** Thẻ của hồ sơ; `today` = ngày làm việc Việt Nam (yyyy-MM-dd) cho mốc "sắp hết hạn". */
export function workQueueCards(profile: WorkProfileKey, today: string): WorkQueueCardDef[] {
  if (profile === "sales") return salesCards(today);
  if (profile === "sales-lead") return salesLeadCards();
  return financeCards();
}
