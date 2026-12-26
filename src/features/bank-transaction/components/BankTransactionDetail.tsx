"use client";

import {
  BANK_TRANSACTION_LABELS,
  BANK_TRANSACTION_PERMISSIONS,
  BANK_TRANSACTION_ROUTES,
} from "@/constants/bank-transaction";
import { NEXT_IN_QUEUE_LABELS } from "@/constants/labels-next-in-queue";
import { useDecidedHere } from "@/hooks/use-decided-here";
import { useCan, usePermissionChecker } from "@/lib/auth/components/Can";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";
import { formatMoney } from "@/lib/format/money";
import { useBreadcrumbLabel } from "@/lib/store/use-breadcrumb-labels";
import { LoadErrorState } from "@/components/backoffice/LoadErrorState";
import { NextInQueue } from "@/components/backoffice/NextInQueue";
import { Notice } from "@/components/shared/Notice";
import { NoticeStrip } from "@/components/shared/NoticeStrip";
import { ObjectHeader } from "@/components/shared/ObjectPage";
import { PageSkeleton } from "@/components/shared/PageSkeleton";

import { allowedBankTransactionActions } from "../lifecycle";
import { useBankTransaction, useNextBankTransaction } from "../queries";
import { reviewReasonText } from "../selectors";

import { BankEvidence } from "./BankEvidence";
import { BankTransactionActions } from "./BankTransactionActions";
import { MatchingInstallments } from "./MatchingInstallments";
import { BANK_TRANSACTION_COPY, BankTransactionStatusDot } from "./primitives";
import { SepayRawJson } from "./SepayRawJson";
import { SuggestionSlotHost } from "./SuggestionSlotHost";
import { TransactionFacts, TransactionResult } from "./TransactionFacts";
import { TransferCluePanel } from "./TransferClue";

import type { BankTransactionDetailProps } from "../suggestion-slot";
import type { BankTransaction } from "../types";

const L = BANK_TRANSACTION_LABELS;

/**
 * Why it waits; once dealt with on this page, what became of it and the next one waiting. Only the Vietnamese sentence of
 * the reason code: `reviewNote` is the system's own English (bo-26).
 */
function WaitingNotice({ transaction: t }: { transaction: BankTransaction }) {
  const waiting = t.status === "NEEDS_REVIEW";
  const decided = useDecidedHere(waiting);
  const next = useNextBankTransaction(t.id, t.direction, decided);
  const reason = reviewReasonText(t.reviewReason);
  if (decided) {
    const ignored = t.status === "IGNORED";
    return (
      <NoticeStrip
        tone={ignored ? "info" : "positive"}
        action={<NextInQueue next={next} emptyLabel={NEXT_IN_QUEUE_LABELS.bankEmpty} />}
      >
        {ignored ? L.decided.ignored : L.decided.assigned}
      </NoticeStrip>
    );
  }
  if (!waiting || !reason) return null;
  return (
    <Notice tone="warning">
      <p className="font-medium">{reason}</p>
    </Notice>
  );
}

function BankTransactionDetailContent({ id, suggestionSlot }: BankTransactionDetailProps) {
  const canRead = useCan(BANK_TRANSACTION_PERMISSIONS.read);
  const can = usePermissionChecker();
  const query = useBankTransaction(id, { enabled: canRead });
  const t = query.data;
  useBreadcrumbLabel(id, t ? formatMoney(t.amount, t.currency) : undefined);
  const back = { href: BANK_TRANSACTION_ROUTES.list };
  if (!canRead)
    return <LoadErrorState error={null} kind="no-read" copy={BANK_TRANSACTION_COPY} back={back} />;
  if (query.isError)
    return (
      <LoadErrorState
        error={query.error}
        copy={BANK_TRANSACTION_COPY}
        back={back}
        onRetry={() => void query.refetch()}
      />
    );
  if (!t) return <PageSkeleton variant="detail" />;
  const actions = allowedBankTransactionActions(t.status, can, t.direction);
  const assignable = actions.includes("assign");

  return (
    <div className="surface-soft surface-compact space-y-5">
      <ObjectHeader
        name={`${L.pageTitle} ${formatMoney(t.amount, t.currency)}`}
        status={<BankTransactionStatusDot status={t.status} direction={t.direction} />}
        meta={
          <span>
            {[L.direction.labels[t.direction], L.sources[t.source] ?? t.source].join(" · ")}
          </span>
        }
        actions={<BankTransactionActions transaction={t} actions={actions} />}
      />
      <WaitingNotice key={t.id} transaction={t} />
      {/* A waiting transaction reads in the order of the work: what the transfer says, which installments fit, the rest */}
      {t.status === "NEEDS_REVIEW" && <TransferCluePanel transaction={t} />}
      {assignable && <MatchingInstallments transaction={t} />}
      {/* Kế hoạch v2 FE-4b: gợi ý khớp của trợ lý, cùng điều kiện; không truyền khe → không vẽ gì */}
      {assignable && suggestionSlot && <SuggestionSlotHost transaction={t} slot={suggestionSlot} />}
      <TransactionFacts transaction={t} />
      {/* Đã ghi: khách, phiếu thu, đợt, người ghi ở "Ghi vào"; tiền ra khớp hoàn tiền và giao dịch bỏ qua ở "Kết quả" */}
      <BankEvidence transaction={t} />
      <TransactionResult transaction={t} />
      <SepayRawJson raw={t.raw} />
    </div>
  );
}

/** Chi tiết giao dịch ngân hàng SePay — gán vào đợt / bỏ qua khi đang chờ xử lý. */
export function BankTransactionDetail({ id, suggestionSlot }: BankTransactionDetailProps) {
  return (
    <PermissionBoundary permissions={[BANK_TRANSACTION_PERMISSIONS.viewPage]}>
      <BankTransactionDetailContent id={id} suggestionSlot={suggestionSlot} />
    </PermissionBoundary>
  );
}
