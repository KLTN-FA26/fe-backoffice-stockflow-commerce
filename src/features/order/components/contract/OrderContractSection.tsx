"use client";

import { useState } from "react";
import { FileSignature } from "lucide-react";

import {
  SALES_CONTRACT_PERMISSIONS,
  SALES_CONTRACT_SIGNED_STATUSES,
  SALES_CONTRACT_STATUS_LABELS,
  SALES_CONTRACT_STATUS_TONE_KEY,
} from "@/constants";
import { CONTRACT_ESIGN_ERRORS } from "@/constants/contract-esign";
import { ORDER_CONTRACT_LABELS } from "@/constants/labels-order-contract";
import { PAYMENT_INSTALLMENT_PERMISSIONS } from "@/constants/payment";
import { toLocalIsoDate } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";
import { useSalesOwnerAccess } from "@/lib/references/sales-owner-queries";
import { SalesOwnerAccessNote } from "@/components/backoffice/SalesOwnerNotes";
import { StatusDot } from "@/components/shared/StatusDot";
import { Button } from "@/components/ui/button";

import { useContractAmendment } from "../../contract-amendment";
import { useOrderInstallmentsSummary } from "../../queries";
import { useSalesContract } from "../../sales-contract-queries";
import {
  readinessBlocks,
  readinessFieldsOf,
  useContractSendReadiness,
} from "../../sales-contract-readiness";
import { contractTermsNeedApproval } from "../../sales-contract-esign-rules";
import { contractBatchPlanMismatch } from "../../sales-contract-batch-plan";
import {
  allowedContractActions,
  contractPapers,
  isOwnerGatedContractAction,
  sendBlockers,
  sendBlockersText,
  signOutcomeText,
} from "../../sales-contract-rules";

import { scrollToSection } from "../scroll-to-section";

import { ContractEsignActions } from "./ContractEsignActions";
import { ContractEsignBadges } from "./ContractEsignBadges";
import { ContractSignaturePanel } from "./ContractSignaturePanel";

import { CancelledContractNotice } from "./CancelledContractNotice";
import { ContractActions } from "./ContractActions";
import { ContractEditor } from "./ContractEditor";
import { ContractSendReadinessPanel } from "./ContractSendReadinessPanel";
import { OrderAmendments } from "./OrderAmendments";
import { ContractDetails } from "./ContractDetails";
import { ContractHistorySection } from "./ContractHistory";
import { ContractLoadState } from "./ContractLoadState";
import { ContractNotice } from "./ContractNotice";
import { ContractSummary } from "./ContractSummary";
import { ContractScheduleTables } from "./ContractScheduleTables";
import { useContractDrafting } from "./useContractDrafting";

import type { ReactNode } from "react";
import type { PermissionCode } from "@/lib/auth/me-permissions";
import type { Order } from "../../types";
import type { ContractDialog } from "./ContractActions";

const S = ORDER_CONTRACT_LABELS.section;
const C = ORDER_CONTRACT_LABELS.create;

/**
 * Khối "Hợp đồng" của chi tiết đơn (WF-02 pha B, docs 14 §4.3 bước 11–16), neo `#contract`.
 * Kế hoạch 2 (04/12): "Lập hợp đồng" lập bản nháp theo mặc định rồi mở thẳng form soạn; ô "Còn thiếu để gửi" (BE
 * `send-readiness`) ở đầu khối, mỗi lý do đưa tới đúng ô; chỉ BE khoá nút Gửi ("còn N mục"), đang tải / lỗi thì vẫn gửi
 * được. BR-S12 (chế độ chặt): khách do Sale khác phụ trách → Lập / Sửa / Gửi / Huỷ hợp đồng hiện nhưng tắt, kèm lý do; việc
 * vận hành của đơn (BR-S13) không bị chặn.
 */
export function OrderContractSection({
  order,
  can,
  children,
}: {
  children?: ReactNode;
  order: Order;
  can: (code: PermissionCode) => boolean;
}) {
  const canRead = can(SALES_CONTRACT_PERMISSIONS.read);
  const query = useSalesContract(order.orderId, canRead);
  const [signed, setSigned] = useState(false);
  const [dialog, setDialog] = useState<ContractDialog>(null);
  // The draft editor below has changes not saved yet: the readiness above is about the saved draft.
  const [editorDirty, setEditorDirty] = useState(false);
  const contract = query.data ?? null;
  // Flow audit 2026-12-03 §6.4: báo giá bổ sung đang mở / hợp đồng lệch đơn đã sửa → chưa ký được.
  const amendment = useContractAmendment(order, contract);
  // BR-S12 — UI-only, Backend phải re-check (409 CUSTOMER_OWNED_BY_OTHER_SALES)
  const owner = useSalesOwnerAccess(order.customerId);
  const ownerBlocked = owner.blockedReason;
  const drafting = useContractDrafting({
    orderId: order.orderId,
    ownerName: owner.ownerName,
    onOwnerError: owner.refresh,
  });
  const today = toLocalIsoDate(new Date().toISOString());
  // BO-UX-28: hợp đồng đã ký → đợt thật (hạn, đã thu / còn), khi người xem đọc được các đợt.
  const signedContract =
    !!contract && (SALES_CONTRACT_SIGNED_STATUSES as readonly string[]).includes(contract.status);
  const installments = useOrderInstallmentsSummary(order.orderId, {
    enabled: canRead && signedContract && can(PAYMENT_INSTALLMENT_PERMISSIONS.read),
  });
  const actions = query.isSuccess ? allowedContractActions(contract, order.status, can) : [];
  const canSend = !!contract && actions.includes("send") && !ownerBlocked;
  const readiness = useContractSendReadiness(order.orderId, contract, canRead && canSend);
  if (!canRead) return <>{children}</>;

  const blockedCount = readinessBlocks(readiness.data);
  const batchPlan = contract ? contractBatchPlanMismatch(contract) : null;
  const outcome = signed ? signOutcomeText(order) : null;
  const editable =
    !!contract &&
    contract.status === "DRAFT" &&
    contract.creditReview !== "PENDING" &&
    contract.termsReview !== "PENDING";
  // Nhắc do FE tự tính, chỉ khi BE chưa trả lời được (API lỗi) — không khoá nút (kế hoạch 2, ràng buộc an toàn).
  const sendHint =
    contract && canSend && readiness.isError
      ? (amendment.blocked ?? contractTermsNeedApproval(contract))
        ? CONTRACT_ESIGN_ERRORS.CONTRACT_TERMS_REVIEW_REQUIRED
        : sendBlockersText(sendBlockers(contract, today))
      : null;
  const live = contract && contract.status !== "CANCELLED" ? contract : null;

  const reading = !!live && !(drafting.editing && editable);
  return (
    // Owner 2026-12-05: contract → signatures → payment/finance/invoices slot → amendments → history.
    <section id="contract" aria-labelledby="contract-title" className="scroll-mt-20 space-y-5">
      <div className="border-border-default bg-bg-surface overflow-hidden rounded-(--section-radius) border shadow-(--card-shadow)">
        <header className="border-border-default flex min-h-12 flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b px-4 py-2.5">
          <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
            <h2
              id="contract-title"
              className="text-ink-primary flex items-center gap-2 text-sm font-semibold"
            >
              <FileSignature className="size-3.5" aria-hidden="true" /> {S.title}
              {contract && (
                <span className="font-[family-name:var(--font-mono)] font-normal">
                  {contract.contractNumber}
                </span>
              )}
            </h2>
            {contract && (
              <StatusDot
                domain="order"
                status={SALES_CONTRACT_STATUS_TONE_KEY[contract.status]}
                label={SALES_CONTRACT_STATUS_LABELS[contract.status]}
              />
            )}
            {contract && <ContractEsignBadges contract={contract} />}
          </div>
          <div className="flex min-w-0 flex-wrap items-center justify-end gap-2">
            {actions.includes("create") && (
              <Button
                size="sm"
                disabled={drafting.creating || !!ownerBlocked}
                title={ownerBlocked ?? undefined}
                aria-describedby={ownerBlocked ? "contract-owner-blocked" : undefined}
                onClick={drafting.start}
              >
                {contract ? C.again : C.start}
              </Button>
            )}
            {live && (
              <ContractEsignActions
                contract={live}
                can={can}
                ownerBlocked={ownerBlocked}
                amendmentBlocked={amendment.blocked}
              />
            )}
            {live && (
              <ContractActions
                contract={live}
                actions={actions}
                onEdit={drafting.open}
                onSigned={() => setSigned(true)}
                dialog={dialog}
                setDialog={setDialog}
                papers={contractPapers(live, order.status)}
                owner={owner}
                amendmentBlocked={amendment.blocked}
                sendBlockedCount={canSend ? blockedCount : null}
                onSendFieldErrors={editable ? drafting.showFieldErrors : undefined}
              />
            )}
          </div>
        </header>
        <div className="space-y-4 p-4">
          {/* BR-S12: lý do khi có nút hợp đồng bị tắt vì người phụ trách; người lo thay thấy dòng của mình. */}
          <SalesOwnerAccessNote
            id="contract-owner-blocked"
            access={{
              blockedReason: actions.some(isOwnerGatedContractAction) ? ownerBlocked : null,
              coverNote: owner.coverNote,
            }}
          />
          <ContractNotice
            orderId={order.orderId}
            customerId={order.customerId}
            contract={contract}
            legalMissing={drafting.legalMissing}
            signedOutcome={outcome}
            sendBlocked={sendHint}
            batchPlan={drafting.editing ? null : batchPlan}
            amendment={amendment}
            created={drafting.draftDefaults}
            canWithdrawReview={actions.includes("withdraw-review")}
            onEdit={actions.includes("edit") && !ownerBlocked ? drafting.open : undefined}
            onSend={canSend && blockedCount == null ? () => setDialog("send") : undefined}
          />
          {live && canSend && (
            <ContractSendReadinessPanel
              readiness={readiness.data}
              pending={readiness.isPending}
              failed={readiness.isError}
              unsaved={drafting.editing && editable && editorDirty}
              onPick={editable ? drafting.pick : () => undefined}
            />
          )}
          {query.isPending || query.isError ? (
            <ContractLoadState
              error={query.isError ? query.error : null}
              onRetry={() => void query.refetch()}
            />
          ) : !contract ? (
            <>
              <p className="text-ink-secondary text-sm">{S.none}</p>
              <CancelledContractNotice orderId={order.orderId} />
            </>
          ) : (
            live &&
            (drafting.editing && editable ? (
              <ContractEditor
                contract={live}
                order={order}
                draftDefaults={drafting.draftDefaults}
                focus={drafting.focus}
                fieldErrors={drafting.fieldErrors}
                readinessFields={readinessFieldsOf(readiness.data)}
                onDirtyChange={setEditorDirty}
                onDone={drafting.close}
                onSaved={() => {
                  drafting.close();
                  // S06-4: về đầu khối hợp đồng — thấy ngay ô "Còn thiếu để gửi", nút Gửi và trạng thái.
                  scrollToSection("contract");
                }}
              />
            ) : (
              <ContractSummary contract={live} />
            ))
          )}
        </div>
      </div>
      {reading && live && <ContractDetails contract={live} />}
      {live && <ContractSignaturePanel orderId={order.orderId} />}
      {reading && live && (
        <ContractScheduleTables
          contract={live}
          section="payment"
          money={(amount) => formatMoney(amount, live.totals.currency)}
          installments={installments.data?.installments}
        />
      )}
      {children}
      <OrderAmendments order={order} contractStatus={live?.status ?? null} amendment={amendment} />
      {query.isSuccess && <ContractHistorySection orderId={order.orderId} withRevisions={!!live} />}
    </section>
  );
}
