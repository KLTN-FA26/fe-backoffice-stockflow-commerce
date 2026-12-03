/** Hàng việc văn phòng của bộ "kho và sản xuất" (bố cục "Tất cả chức năng"). */
import {
  ADMIN_ROUTES,
  CHAT_PERMISSIONS,
  CREDIT_HOLD_PERMISSIONS,
  DESIGN_QUOTE_REQUEST_PERMISSIONS,
  QUOTE_PERMISSIONS,
} from "@/constants";
import { WORK_QUEUE_API as API, WORK_QUEUE_LABELS, WORK_QUEUE_LIMITS } from "@/constants/dashboard";
import {
  PAYMENT_INSTALLMENT_PERMISSIONS,
  PAYMENT_RECEIPT_PERMISSIONS,
  PAYMENT_ROUTES,
} from "@/constants/payment";
import { addDays } from "@/lib/date-range";

import { row } from "./work-queue-row";

import type { WorkQueueCardDef } from "./work-queue-row";

const R = WORK_QUEUE_LABELS.rows;

/**
 * Ô của bố cục cũ (L-12, `RoleKpis`) — chat, yêu cầu báo giá, báo giá sắp hết hạn, đợt cần thu, đơn treo tín dụng — cho
 * người "Tất cả chức năng" còn giữ quyền của chúng, thành hàng việc đếm đúng danh sách đã lọc (không mất ô nào khi bỏ
 * dải ô cũ). Tin chat chưa đọc của dải cũ thành "hội thoại khách chờ bạn trả lời" (có danh sách lọc `awaitingReply`).
 */
export function officeRows(today: string): WorkQueueCardDef {
  const collect = [PAYMENT_INSTALLMENT_PERMISSIONS.read, PAYMENT_RECEIPT_PERMISSIONS.create];
  return {
    key: "office",
    rows: [
      row(
        "awaiting-reply",
        R.awaitingReplyConversations,
        [CHAT_PERMISSIONS.read],
        API.chatConversations,
        { awaitingReply: "true" },
        ADMIN_ROUTES.chat.list,
        { linkParams: { awaitingReply: "1" } },
      ),
      row(
        "quote-requests-open",
        R.quoteRequestsOpen,
        [DESIGN_QUOTE_REQUEST_PERMISSIONS.read],
        API.projectQuoteRequests,
        { status: "OPEN" },
        ADMIN_ROUTES.designProjectQuoteRequests.list,
      ),
      row(
        "quote-expiring",
        R.quoteExpiring,
        [QUOTE_PERMISSIONS.read],
        API.quotes,
        { status: "SENT", validUntilTo: addDays(today, WORK_QUEUE_LIMITS.expiringWithinDays) },
        ADMIN_ROUTES.quotes.list,
      ),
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
      // READ để gọi được hàng chờ, APPROVE để chỉ người duyệt thấy (như ô cũ)
      row(
        "credit-holds",
        R.creditHolds,
        [CREDIT_HOLD_PERMISSIONS.read, CREDIT_HOLD_PERMISSIONS.approve],
        API.creditHolds,
        {},
        ADMIN_ROUTES.orders.creditHolds,
        { linkParams: { tab: "orders" } },
      ),
    ],
  };
}
