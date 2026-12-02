/** Thẻ việc của hồ sơ Quản lý kinh doanh (HOP-DONG-API-1 §E2, KE-HOACH §3.3). */
import {
  ADMIN_ROUTES,
  CHAT_PERMISSIONS,
  PRODUCT_PERMISSIONS,
  PRODUCTION_SCHEDULE_PERMISSIONS,
  QUOTE_PERMISSIONS,
  QUOTE_PRICE_APPROVAL_PERMISSIONS,
} from "@/constants";
import { CONTRACT_ESIGN_PATHS, CONTRACT_ESIGN_PERMISSIONS } from "@/constants/contract-esign";
import { WORK_QUEUE_API as API, WORK_QUEUE_LABELS } from "@/constants/dashboard";
import { FREIGHT_OVERRUN_PERMISSIONS, SALES_CONTRACT_PERMISSIONS } from "@/constants/permissions";
import { FREIGHT_OVERRUN_REVIEW_STATUS } from "@/constants/statuses";
import {
  OWNER_CHANGE_REQUEST_PERMISSIONS,
  SALES_LEAD_PERMISSIONS,
  SALES_OWNER_PERMISSIONS,
  SALES_ROUTES,
} from "@/constants/sales-owner";

import { row } from "./work-queue-row";

import type { WorkQueueCardDef } from "./work-queue-row";

const R = WORK_QUEUE_LABELS.rows;
/** Nhóm khai báo theo phân hệ gần nhất; thẻ trên trang do `work-areas.ts` quyết định theo từng hàng. */
const C = WORK_QUEUE_LABELS.areas;

/** Thẻ của hồ sơ Quản lý kinh doanh: việc chờ duyệt, phân công, chất lượng phục vụ, rủi ro giao. */
export function salesLeadCards(): WorkQueueCardDef[] {
  const supervise = [CHAT_PERMISSIONS.read, CHAT_PERMISSIONS.superviseRead];
  const assign = [SALES_OWNER_PERMISSIONS.update];
  return [
    {
      key: "awaiting-approval",
      title: C.contracts,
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
        // VC-12 (HOP-DONG-API §5.2): chuyến xe có giá vượt ngân sách chờ Quản lý kinh doanh duyệt — hàng chờ đọc `status`
        // từ URL cùng khoá nên gửi đúng `status=REQUESTED` như lệnh đếm
        row(
          "freight-overrun-pending",
          R.freightOverrunPending,
          [FREIGHT_OVERRUN_PERMISSIONS.read, FREIGHT_OVERRUN_PERMISSIONS.approve],
          API.freightOverrunReviews,
          { status: FREIGHT_OVERRUN_REVIEW_STATUS.REQUESTED },
          ADMIN_ROUTES.freightOverruns.list,
        ),
      ],
    },
    {
      key: "needs-assignment",
      title: C.customers,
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
      title: C.chat,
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
      title: C.contracts,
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
