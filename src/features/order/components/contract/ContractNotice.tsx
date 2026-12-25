"use client";

import Link from "next/link";

import { ADMIN_ROUTES } from "@/constants";
import { CONTRACT_ESIGN_LABELS as L, CONTRACT_ESIGN_PERMISSIONS } from "@/constants/contract-esign";
import { FINAL_ROUND_LABELS as F } from "@/constants/labels-final-round";
import { NEXT_IN_QUEUE_LABELS } from "@/constants/labels-next-in-queue";
import { ORDER_CONTRACT_LABELS } from "@/constants/labels-order-contract";

import { useDecidedHere } from "@/hooks/use-decided-here";

import { NextInQueue } from "@/components/backoffice/NextInQueue";
import { Notice } from "@/components/shared/Notice";
import { NoticeStrip } from "@/components/shared/NoticeStrip";

import { useNextContract } from "../../sales-contract-next";
import { signOutcomeText } from "../../sales-contract-rules";
import { termsReviewOutcome } from "../../sales-contract-terms-review";

import { BatchPlanNotice } from "./BatchPlanNotice";
import { ContractAmendmentNotice } from "./ContractAmendmentNotice";
import { ContractCreditReviewNotice } from "./ContractCreditReviewNotice";
import { ContractCreditWarning } from "./ContractCreditWarning";
import { ContractTermsReviewNotice } from "./ContractTermsReviewNotice";

import type { PermissionCode } from "@/lib/auth/me-permissions";
import type { ContractAmendmentState } from "../../contract-amendment";
import type { BatchPlanMismatch } from "../../sales-contract-batch-plan";
import type { SalesContract } from "../../sales-contract-schemas";
import type { Order } from "../../types";

/** Hợp đồng đang có thông báo duyệt tín dụng (chờ duyệt, hoặc lượt gần nhất bị từ chối khi còn nháp — 15 BR-11). */
function hasCreditReviewNotice(contract: SalesContract): boolean {
  return (
    contract.creditReview === "PENDING" ||
    (contract.status === "DRAFT" && contract.latestCreditReview?.outcome === "REJECTED")
  );
}

/**
 * MỘT dải thông báo của khối Hợp đồng (GIAO-DIEN §3.2; Fiori message strip): điều quan trọng nhất theo thứ tự — chưa lập
 * được (thiếu hồ sơ pháp lý) > kết quả vừa ký > điều khoản vừa được quyết trên trang này > báo giá bổ sung đang mở / hợp
 * đồng lệch đơn đã sửa (flow audit 2026-12-03 §6.4) > điều khoản bị từ chối (kèm lý do của Kế toán khi tín dụng cũng bị
 * từ chối) > chưa gửi được > duyệt tín dụng > cảnh báo công nợ > lệch số đợt. Các thông báo khác không xếp chồng bên dưới. Vừa ký hoặc vừa duyệt xong thì dải kết quả
 * kèm hợp đồng chờ kế tiếp. `key` theo hợp đồng.
 */
export function ContractNotice({
  order,
  contract,
  can,
  legalMissing,
  signed,
  sendBlocked,
  batchPlan,
  canWithdrawReview,
  onEdit,
  onSend,
  amendment,
}: {
  order: Order;
  contract: SalesContract | null;
  can: (code: PermissionCode) => boolean;
  legalMissing: string | null;
  /** The paper signing was recorded on this page. */
  signed: boolean;
  /**
   * Nhắc FE tự tính vì sao có thể chưa gửi được (thiếu / sai hạn giao, điều khoản chờ duyệt) — chỉ khi Sale có nút Gửi
   * và chưa có câu trả lời của BE (`send-readiness` lỗi); không khoá nút.
   */
  sendBlocked: string | null;
  batchPlan: BatchPlanMismatch | null;
  canWithdrawReview: boolean;
  onEdit?: () => void;
  onSend?: () => void;
  amendment?: ContractAmendmentState;
}) {
  const termsDecidedHere = useDecidedHere(contract?.termsReview === "PENDING");
  const signedHere =
    useDecidedHere(contract?.status === "CUSTOMER_SIGNED") && contract?.status === "SIGNED";
  const nextToSign = useNextContract(
    "signing",
    order.orderId,
    signedHere && can(CONTRACT_ESIGN_PERMISSIONS.signature),
  );
  if (legalMissing)
    return (
      <Notice tone="warning" live>
        <span>
          {legalMissing}{" "}
          {order.customerId && (
            <Link
              href={ADMIN_ROUTES.customers.legalProfile(
                order.customerId,
                ADMIN_ROUTES.orders.contract(order.orderId),
              )}
              className="text-accent-text font-medium hover:underline"
            >
              {ORDER_CONTRACT_LABELS.section.legal}
            </Link>
          )}
        </span>
      </Notice>
    );
  const signedOutcome =
    signed || signedHere ? (signOutcomeText(order) ?? (signedHere ? L.signed : null)) : null;
  if (signedOutcome)
    return (
      <NoticeStrip
        tone="positive"
        action={<NextInQueue next={nextToSign} emptyLabel={NEXT_IN_QUEUE_LABELS.signingEmpty} />}
      >
        {signedOutcome}
      </NoticeStrip>
    );
  if (!contract || contract.status === "CANCELLED") return null;
  const termsNotice = termsReviewOutcome(contract) && (
    <ContractTermsReviewNotice
      contract={contract}
      can={can}
      decidedHere={termsDecidedHere}
      onEdit={onEdit}
    />
  );
  if (termsDecidedHere && termsNotice) return termsNotice;
  if (amendment?.blocked)
    return (
      <>
        <ContractAmendmentNotice amendment={amendment} />
        {contract.supplementInPreparation && <Notice tone="info">{F.supplementPreparing}</Notice>}
      </>
    );
  if (contract.supplementInPreparation) return <Notice tone="info">{F.supplementPreparing}</Notice>;
  if (contract.status === "DRAFT" && contract.termsReview === "REJECTED")
    return (
      <>
        {termsNotice}
        {/* Accounting may have sent the same draft back before the manager did: the Sale has both reasons to answer */}
        {hasCreditReviewNotice(contract) && (
          <ContractCreditReviewNotice contract={contract} canWithdraw={canWithdrawReview} />
        )}
      </>
    );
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
  return null;
}
