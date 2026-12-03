"use client";

import Link from "next/link";

import { ADMIN_ROUTES } from "@/constants";
import { ORDER_CONTRACT_LABELS } from "@/constants/labels-order-contract";
import { Notice } from "@/components/shared/Notice";

import { BatchPlanNotice } from "./BatchPlanNotice";
import { ContractCreditReviewNotice } from "./ContractCreditReviewNotice";
import { ContractCreditWarning } from "./ContractCreditWarning";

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
 * lập. Các thông báo khác không xếp chồng bên dưới.
 */
export function ContractNotice({
  orderId,
  customerId,
  contract,
  legalMissing,
  signedOutcome,
  sendBlocked,
  batchPlan,
  reviewFirst,
  canWithdrawReview,
  onEdit,
  onSend,
}: {
  orderId: string;
  customerId: string | null | undefined;
  contract: SalesContract | null;
  legalMissing: string | null;
  signedOutcome: string | null;
  /** Lý do chưa gửi được (thiếu / sai cửa sổ giao, điều khoản chờ duyệt) — chỉ khi Sale có nút Gửi. */
  sendBlocked: string | null;
  batchPlan: BatchPlanMismatch | null;
  reviewFirst: boolean;
  canWithdrawReview: boolean;
  onEdit?: () => void;
  onSend?: () => void;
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
  if (reviewFirst && contract.status === "DRAFT")
    return (
      <Notice tone="positive" live>
        {ORDER_CONTRACT_LABELS.create.created(contract.contractNumber)}
      </Notice>
    );
  return null;
}
