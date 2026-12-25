"use client";

import { useState } from "react";
import { cn } from "cn";
import { FileSignature } from "lucide-react";

import {
  SALES_CONTRACT_PERMISSIONS,
  SALES_CONTRACT_STATUS_LABELS,
  SALES_CONTRACT_STATUS_TONE_KEY,
} from "@/constants";
import { CONTRACT_ESIGN_ERRORS } from "@/constants/contract-esign";
import { ORDER_CONTRACT_LABELS } from "@/constants/labels-order-contract";
import { toLocalIsoDate } from "@/lib/format/date";
import { useSalesOwnerAccess } from "@/lib/references/sales-owner-queries";
import { SalesOwnerAccessNote } from "@/components/backoffice/SalesOwnerNotes";
import { StatusDot } from "@/components/shared/StatusDot";
import { Button } from "@/components/ui/button";

import { useContractAmendment } from "../../contract-amendment";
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
} from "../../sales-contract-rules";

import { scrollToSection } from "../scroll-to-section";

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
import { ContractPaymentPlan } from "./ContractPaymentPlan";
import { ContractSummary } from "./ContractSummary";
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
  const actions = query.isSuccess ? allowedContractActions(contract, order.status, can) : [];
  const canSend = !!contract && actions.includes("send") && !ownerBlocked;
  const readiness = useContractSendReadiness(order.orderId, contract, canRead && canSend);
  if (!canRead) return <>{children}</>;

  const blockedCount = readinessBlocks(readiness.data);
  const batchPlan = contract ? contractBatchPlanMismatch(contract) : null;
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

  const editing = !!live && drafting.editing && editable;
  const reading = !!live && !editing;
  return (
    // Owner 2026-12-05: contract → signatures → payment/finance/invoices slot → amendments → history.
    <section
      id="contract"
      aria-labelledby="contract-title"
      // Room for the editor's fixed bar at the end of the page, not inside the contract's card
      className={cn("scroll-mt-20 space-y-5", editing && "pb-24")}
    >
      <div className="border-border-default bg-bg-surface overflow-hidden rounded-(--section-radius) border shadow-(--card-shadow)">
        <header className="border-border-default flex min-h-12 flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b px-4 py-2.5 has-[+div:empty]:border-b-0">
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
              <ContractActions
                key={live.id}
                contract={live}
                can={can}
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
        <div className="space-y-4 p-4 empty:hidden">
          {/* BR-S12: lý do khi có nút hợp đồng bị tắt vì người phụ trách; người lo thay thấy dòng của mình. */}
          <SalesOwnerAccessNote
            id="contract-owner-blocked"
            access={{
              blockedReason: actions.some(isOwnerGatedContractAction) ? ownerBlocked : null,
              coverNote: owner.coverNote,
            }}
          />
          <ContractNotice
            key={contract?.id ?? "none"}
            order={order}
            contract={contract}
            can={can}
            legalMissing={drafting.legalMissing}
            signed={signed}
            sendBlocked={sendHint}
            batchPlan={drafting.editing ? null : batchPlan}
            amendment={amendment}
            created={drafting.draftDefaults}
            canWithdrawReview={actions.includes("withdraw-review")}
            // The editor already open: "Sửa" in the notice would do nothing
            onEdit={
              actions.includes("edit") && !ownerBlocked && !editing ? drafting.open : undefined
            }
            onSend={canSend && blockedCount == null ? () => setDialog("send") : undefined}
          />
          {live && canSend && (
            <ContractSendReadinessPanel
              readiness={readiness.data}
              pending={readiness.isPending}
              failed={readiness.isError}
              unsaved={editing && editorDirty}
              waitsForAccounting={live.status === "DRAFT" && !!live.creditWarning}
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
            (editing ? (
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
              <ContractSummary contract={live} order={order} />
            ))
          )}
        </div>
      </div>
      {reading && live && <ContractDetails contract={live} />}
      {live && <ContractSignaturePanel orderId={order.orderId} draft={live.status === "DRAFT"} />}
      {reading && live && <ContractPaymentPlan contract={live} order={order} can={can} />}
      {children}
      <OrderAmendments order={order} contractStatus={live?.status ?? null} amendment={amendment} />
      {query.isSuccess && <ContractHistorySection orderId={order.orderId} withRevisions={!!live} />}
    </section>
  );
}
