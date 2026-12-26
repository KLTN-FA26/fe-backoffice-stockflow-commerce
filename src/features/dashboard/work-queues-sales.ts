/** Thẻ việc của hồ sơ Kinh doanh (HOP-DONG-API-1 §E2, KE-HOACH §2.3). */
import {
  ADMIN_ROUTES,
  CHAT_PERMISSIONS,
  CANCELLATION_REQUEST_PERMISSIONS,
  DESIGN_QUOTE_REQUEST_PERMISSIONS,
  DESIGN_SALES_REVIEW_PERMISSIONS,
  ORDER_PERMISSIONS,
  PRODUCTION_SCHEDULE_PERMISSIONS,
  QUOTE_PERMISSIONS,
} from "@/constants";
import { CONTRACT_ESIGN_PATHS } from "@/constants/contract-esign";
import { WORK_QUEUE_API as API, WORK_QUEUE_LABELS, WORK_QUEUE_LIMITS } from "@/constants/dashboard";
import { EINVOICE_PERMISSIONS, EINVOICE_ROUTES } from "@/constants/einvoice";
import { PAYMENT_INSTALLMENT_PERMISSIONS, PAYMENT_ROUTES } from "@/constants/payment";
import { SALES_CONTRACT_PERMISSIONS } from "@/constants/permissions";
import { RETURN_ROUTES, RMA_PERMISSIONS } from "@/constants/returns";
import { SALES_LEAD_PERMISSIONS, SALES_ROUTES } from "@/constants/sales-owner";
import { addDays } from "@/lib/date-range";

import { UNANSWERED_QUOTES_ROW } from "./work-home-ages";
import { MINE, row } from "./work-queue-row";
import { internalQuestionsRow } from "./work-queues-chat";
import { pricingSalesRows } from "./work-queues-costing";

import type { WorkQueueCardDef } from "./work-queue-row";

const R = WORK_QUEUE_LABELS.rows;

/** Thẻ của hồ sơ Kinh doanh — mọi hàng "của tôi" = khách mình phụ trách hoặc đang lo thay hôm nay (QUYET-DINH B4). */
export function salesCards(today: string): WorkQueueCardDef[] {
  const dqr = [DESIGN_QUOTE_REQUEST_PERMISSIONS.read];
  const quotes = [QUOTE_PERMISSIONS.read];
  const contracts = [SALES_CONTRACT_PERMISSIONS.read];
  const progress = [PRODUCTION_SCHEDULE_PERMISSIONS.read];
  const installments = [PAYMENT_INSTALLMENT_PERMISSIONS.read];
  const invoices = [EINVOICE_PERMISSIONS.read];
  return [
    {
      key: "waiting-customers",
      rows: [
        // BE `awaitingReply` (quyết định của lead về BN-5): đếm hội thoại còn mở mình phải trả lời — được giao, hoặc của
        // khách mình phụ trách / lo thay hôm nay — có tin của KHÁCH mình chưa đọc (không đếm tin hệ thống, ghi chú đồng
        // nghiệp). Hộp thư nhận cờ URL `awaitingReply=1` và gửi lại đúng `awaitingReply=true`, không cờ phạm vi.
        row(
          "awaiting-reply",
          R.awaitingReplyConversations,
          [CHAT_PERMISSIONS.read],
          API.chatConversations,
          { awaitingReply: "true" },
          ADMIN_ROUTES.chat.list,
          { linkParams: { awaitingReply: "1" } },
        ),
        internalQuestionsRow(),
      ],
    },
    {
      key: "leads-to-contact",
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
      rows: [
        // BE chỉ trả lượt của khách người gọi phụ trách / lo thay hôm nay — không có tham số `responsibleToMe`
        row(
          "designs-to-review",
          R.designsToReview,
          [DESIGN_SALES_REVIEW_PERMISSIONS.read],
          API.designSalesReviews,
          { status: "WAITING" },
          ADMIN_ROUTES.designSalesReviews.list,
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
      rows: [
        // Yêu cầu xin giá đã có giá (lập báo giá) hoặc bị trả lại (sửa, gửi lại) — HOP-DONG-API §2
        ...pricingSalesRows(),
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
        // HOP-DONG-API-A §3: báo giá đã gửi, khách chưa chấp nhận / chưa yêu cầu sửa. Đếm bằng chính danh sách hàng mở
        // (`/admin/quotes?status=SENT&responsibleToMe=true`, số trên ô = số dòng); tuổi + quá mốc nhắc lấy ở work-home.
        row(
          UNANSWERED_QUOTES_ROW,
          R.quoteUnanswered,
          quotes,
          API.quotes,
          { status: "SENT", ...MINE },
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
      rows: [
        // Đơn còn nháp = hợp đồng chưa tới tay khách. Màn đơn giữ trạng thái trên URL bằng tên FE
        row(
          "orders-draft",
          R.ordersDraft,
          [ORDER_PERMISSIONS.viewPage, ORDER_PERMISSIONS.read, SALES_CONTRACT_PERMISSIONS.read],
          API.orders,
          { status: "DRAFT", ...MINE },
          ADMIN_ROUTES.orders.list,
          { linkParams: { status: "Draft", ...MINE } },
        ),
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
        // D58 §2.I: cùng endpoint đếm + `overdue=true`; link mở danh sách với đúng bộ lọc (khoá URL `overdue`)
        row(
          "deliveries-overdue",
          R.deliveriesOverdue,
          [ORDER_PERMISSIONS.read],
          API.deliveryFailureCount,
          { status: "OPEN", overdue: "true", ...MINE },
          ADMIN_ROUTES.orders.deliveryFailures,
          { field: "count" },
        ),
        // GT-43 (hợp đồng API P8 §L1): thẻ SENT chờ Sale chọn hướng; danh sách không phân trang → đếm số phần tử
        row(
          "shortfalls-to-choose",
          R.shortfallsToChoose,
          [ORDER_PERMISSIONS.read],
          API.shortfallCards,
          { status: "SENT", ...MINE },
          ADMIN_ROUTES.orders.shortfallCards,
          { field: "items" },
        ),
        // P7 (docs 17 §4.16 bước 73): thẻ bớt chọn sẵn chờ thực hiện, mở đúng bộ lọc
        row(
          "shortfalls-to-execute",
          R.shortfallsToExecute,
          [ORDER_PERMISSIONS.read],
          API.shortfallCards,
          { status: "ANSWERED", ...MINE },
          ADMIN_ROUTES.orders.shortfallCards,
          { field: "items" },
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
