/** Thẻ việc của hồ sơ Quản lý kinh doanh (HOP-DONG-API-1 §E2, KE-HOACH §3.3). */
import {
  ADMIN_ROUTES,
  CHAT_PERMISSIONS,
  PRODUCTION_SCHEDULE_PERMISSIONS,
  QUOTE_PERMISSIONS,
  QUOTE_PRICE_APPROVAL_PERMISSIONS,
} from "@/constants";
import { CONTRACT_ESIGN_PATHS, CONTRACT_ESIGN_PERMISSIONS } from "@/constants/contract-esign";
import { WORK_QUEUE_API as API, WORK_QUEUE_LABELS } from "@/constants/dashboard";
import { ROUTE_CHANGE_PERMISSIONS, SALES_CONTRACT_PERMISSIONS } from "@/constants/permissions";
import {
  OWNER_CHANGE_REQUEST_PERMISSIONS,
  SALES_LEAD_PERMISSIONS,
  SALES_OWNER_PERMISSIONS,
  SALES_ROUTES,
} from "@/constants/sales-owner";

import { row } from "./work-queue-row";
import { costSheetsExpiringRow, routeChangeRow } from "./work-queues-costing";

import type { WorkQueueCardDef } from "./work-queue-row";

const R = WORK_QUEUE_LABELS.rows;

/** Thẻ của hồ sơ Quản lý kinh doanh: việc chờ duyệt, phân công, chất lượng phục vụ, rủi ro giao. */
export function salesLeadCards(): WorkQueueCardDef[] {
  const supervise = [CHAT_PERMISSIONS.read, CHAT_PERMISSIONS.superviseRead];
  const assign = [SALES_OWNER_PERMISSIONS.update];
  return [
    {
      key: "awaiting-approval",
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
      ],
    },
    {
      // Quản lý kinh doanh chỉ theo dõi (Kế toán gia hạn) — giá vốn hết hạn làm báo giá mới thiếu giá sàn
      key: "costing",
      rows: [
        costSheetsExpiringRow(),
        // Đổi phương án làm giá vốn tăng chờ QLKD duyệt (HOP-DONG-API §5)
        routeChangeRow(
          "route-changes-to-approve",
          R.routeChangesToApprove,
          ROUTE_CHANGE_PERMISSIONS.approve,
          "AWAITING_APPROVAL",
        ),
      ],
    },
    {
      key: "needs-assignment",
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
