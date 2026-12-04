"use client";

import Link from "next/link";

import { ADMIN_ROUTES } from "@/constants";
import { FINAL_ROUND_LABELS as F } from "@/constants/labels-final-round";
import { ORDER_CONTRACT_LABELS } from "@/constants/labels-order-contract";

import { Notice } from "@/components/shared/Notice";

import { BatchPlanNotice } from "./BatchPlanNotice";
import { ContractAmendmentNotice } from "./ContractAmendmentNotice";
import { ContractCreditReviewNotice } from "./ContractCreditReviewNotice";
import { ContractCreditWarning } from "./ContractCreditWarning";

import type { ContractAmendmentState } from "../../contract-amendment";
import type { BatchPlanMismatch } from "../../sales-contract-batch-plan";
import type { SalesContract } from "../../sales-contract-schemas";

/** Hợp đồng đang có thông báo duyệt tín dụng (chờ duyệt, hoặc lượt gần nhất bị từ chối khi còn nháp — 15 BR-11). */
function hasCreditReviewNotice(contract: SalesContract): boolean {
  return (
    contract.creditReview === "PENDING" ||
    (contract.status === "DRAFT" && contract.latestCreditReview?.outcome === "REJECTED")
  );
}

/**
 * MỘT dải thông báo của khối Hợp đồng (GIAO-DIEN §3.2; Fiori message strip): điều quan trọng nhất theo thứ tự — chưa lập
 * được (thiếu hồ sơ pháp lý) > kết quả vừa ký > chưa gửi được > duyệt tín dụng > cảnh báo công nợ > lệch số đợt > vừa
 * lập. Báo giá bổ sung đang mở / hợp đồng lệch đơn đã sửa (flow audit 2026-12-03 §6.4) đứng trước "chưa gửi được". Các
 * thông báo khác không xếp chồng bên dưới.
 */
export function ContractNotice({
  orderId,
  customerId,
  contract,
  legalMissing,
  signedOutcome,
  sendBlocked,
  batchPlan,
  created,
  canWithdrawReview,
  onEdit,
  onSend,
  amendment,
}: {
  orderId: string;
  customerId: string | null | undefined;
  contract: SalesContract | null;
  legalMissing: string | null;
  signedOutcome: string | null;
  /**
   * Nhắc FE tự tính vì sao có thể chưa gửi được (thiếu / sai hạn giao, điều khoản chờ duyệt) — chỉ khi Sale có nút Gửi
   * và chưa có câu trả lời của BE (`send-readiness` lỗi); không khoá nút.
   */
  sendBlocked: string | null;
  batchPlan: BatchPlanMismatch | null;
  /** Vừa lập trong phiên này (kế hoạch 2: form soạn đã mở sẵn). */
  created: boolean;
  canWithdrawReview: boolean;
  onEdit?: () => void;
  onSend?: () => void;
  amendment?: ContractAmendmentState;
}) {
  if (legalMissing)
    return (
      <Notice tone="warning" live>
        <span>
          {legalMissing}{" "}
          {customerId && (
            <Link
              href={ADMIN_ROUTES.customers.legalProfile(
                customerId,
                ADMIN_ROUTES.orders.contract(orderId),
              )}
              className="text-accent-text font-medium hover:underline"
            >
              {ORDER_CONTRACT_LABELS.section.legal}
            </Link>
          )}
        </span>
      </Notice>
    );
  if (signedOutcome) return <Notice tone="positive">{signedOutcome}</Notice>;
  if (!contract || contract.status === "CANCELLED") return null;
  if (amendment?.blocked)
    return (
      <>
        <ContractAmendmentNotice amendment={amendment} />
        {contract.supplementInPreparation && <Notice tone="info">{F.supplementPreparing}</Notice>}
      </>
    );
  if (contract.supplementInPreparation) return <Notice tone="info">{F.supplementPreparing}</Notice>;
  if (sendBlocked)
    return (
      <div id="contract-send-blocked">
        <Notice tone="warning">{sendBlocked}</Notice>
      </div>
    );
  if (hasCreditReviewNotice(contract))
    return <ContractCreditReviewNotice contract={contract} canWithdraw={canWithdrawReview} />;
  if (contract.status === "DRAFT" && contract.creditWarning && contract.termsReview !== "PENDING")
    return <ContractCreditWarning contract={contract} onEdit={onEdit} onSend={onSend} />;
  if (batchPlan) return <BatchPlanNotice mismatch={batchPlan} />;
  if (created && contract.status === "DRAFT")
    return (
      <Notice tone="positive" live>
        {ORDER_CONTRACT_LABELS.create.created(contract.contractNumber)}
      </Notice>
    );
  return null;
}
