/** Thẻ việc của hồ sơ Kế toán (HOP-DONG-API-1 §E2, KE-HOACH §4.3). */
import { ADMIN_ROUTES, CREDIT_HOLD_PERMISSIONS, ORDER_PERMISSIONS } from "@/constants";
import {
  BANK_TRANSACTION_PERMISSIONS,
  BANK_TRANSACTION_ROUTES,
} from "@/constants/bank-transaction";
import { CREDIT_REQUEST_PERMISSIONS, CREDIT_REQUEST_ROUTES } from "@/constants/credit-request";
import { WORK_QUEUE_API as API, WORK_QUEUE_LABELS, WORK_QUEUE_LIMITS } from "@/constants/dashboard";
import { EINVOICE_PERMISSIONS, EINVOICE_ROUTES } from "@/constants/einvoice";
import {
  PAYMENT_INSTALLMENT_PERMISSIONS,
  PAYMENT_RECEIPT_PERMISSIONS,
  PAYMENT_ROUTES,
} from "@/constants/payment";
import {
  ADDRESS_CHANGE_FEE_PERMISSIONS,
  COST_SHEET_PERMISSIONS,
  PAYMENT_REFUND_PERMISSIONS,
  PAYMENT_SCHEDULE_PERMISSIONS,
  REDELIVERY_FEE_PERMISSIONS,
} from "@/constants/permissions";
import { RETURN_ROUTES, RMA_PERMISSIONS, RMA_RESOLUTION_PERMISSIONS } from "@/constants/returns";

import { row } from "./work-queue-row";
import { internalQuestionsRow } from "./work-queues-chat";
import { costSheetsExpiringRow, pricingCostingRows } from "./work-queues-costing";

import type { WorkQueueCardDef } from "./work-queue-row";

const R = WORK_QUEUE_LABELS.rows;

/** Thẻ của hồ sơ Kế toán: tiền về, đợt cần thu, duyệt công nợ, hạn mức + lịch mặc định, giá vốn, hoá đơn, hoàn tiền, câu hỏi. */
export function financeCards(): WorkQueueCardDef[] {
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
      // Đợt báo giá theo giá vốn: Kế toán nhập giá vốn cho hàng chờ và gia hạn bảng sắp hết hạn (CREATE)
      key: "costing",
      rows: [...pricingCostingRows(), costSheetsExpiringRow([COST_SHEET_PERMISSIONS.create])],
    },
    {
      key: "invoices-to-handle",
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
          R.invoicesBuyerAwaitingSales,
          invoices,
          API.einvoices,
          { warning: "BUYER_PROFILE_INCOMPLETE" },
          EINVOICE_ROUTES.list,
        ),
      ],
    },
    {
      // HOP-DONG-API-L6 §D, §E: phí do Kế toán nhập — danh sách không phân trang, đếm số phần tử (tối đa `limit`)
      key: "customer-fault-fees",
      rows: [
        row(
          "redelivery-fees-pending",
          R.redeliveryFeesPending,
          [REDELIVERY_FEE_PERMISSIONS.read, REDELIVERY_FEE_PERMISSIONS.create],
          API.redeliveryFeesPending,
          { limit: String(WORK_QUEUE_LIMITS.unpagedListLimit) },
          PAYMENT_ROUTES.redeliveryFees,
          { field: "items", linkParams: {} },
        ),
        row(
          "address-surcharges-pending",
          R.addressSurchargesPending,
          [ADDRESS_CHANGE_FEE_PERMISSIONS.read, ADDRESS_CHANGE_FEE_PERMISSIONS.create],
          API.addressSurchargesPending,
          { limit: String(WORK_QUEUE_LIMITS.unpagedListLimit) },
          PAYMENT_ROUTES.addressSurcharges,
          { field: "items", linkParams: {} },
        ),
      ],
    },
    {
      key: "refunds-returns",
      rows: [
        row(
          "refunds-outstanding",
          R.refundsOutstanding,
          [PAYMENT_REFUND_PERMISSIONS.read],
          API.refunds,
          { outstanding: "true" },
          PAYMENT_ROUTES.refunds.list,
        ),
        // The page asks for the order right, the list for READ and its button for CREATE
        row(
          "redelivery-refunds-owed",
          R.redeliveryRefundsOwed,
          [
            ORDER_PERMISSIONS.read,
            PAYMENT_REFUND_PERMISSIONS.read,
            PAYMENT_REFUND_PERMISSIONS.create,
          ],
          API.redeliveryRefundsOwed,
          { limit: String(WORK_QUEUE_LIMITS.unpagedListLimit) },
          PAYMENT_ROUTES.redeliveryRefunds,
          { field: "items", linkParams: {} },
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
    { key: "colleague-questions", rows: [internalQuestionsRow()] },
  ];
}
