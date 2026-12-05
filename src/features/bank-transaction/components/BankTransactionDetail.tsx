"use client";

import {
  BANK_TRANSACTION_LABELS,
  BANK_TRANSACTION_PERMISSIONS,
  BANK_TRANSACTION_ROUTES,
} from "@/constants/bank-transaction";
import { useCan, usePermissionChecker } from "@/lib/auth/components/Can";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";
import { formatDateTime } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";
import { useBreadcrumbLabel } from "@/lib/store/use-breadcrumb-labels";
import { LoadErrorState } from "@/components/backoffice/LoadErrorState";
import { DetailPanel, Fact, FactGrid } from "@/components/shared/DetailPanel";
import { Notice } from "@/components/shared/Notice";
import { ObjectHeader } from "@/components/shared/ObjectPage";
import { PageSkeleton } from "@/components/shared/PageSkeleton";

import { allowedBankTransactionActions } from "../lifecycle";
import { useBankTransaction } from "../queries";
import { reviewReasonText } from "../selectors";

import { BankEvidence } from "./BankEvidence";
import { BankRaw } from "./BankRaw";
import { BankTransactionActions } from "./BankTransactionActions";
import { MatchingInstallments } from "./MatchingInstallments";
import { BANK_TRANSACTION_COPY, BankTransactionStatusDot, MONO } from "./primitives";
import { SuggestionSlotHost } from "./SuggestionSlotHost";

import type { BankTransactionDetailProps } from "../suggestion-slot";

const DASH = "—";
const L = BANK_TRANSACTION_LABELS;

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
  const reason = reviewReasonText(t.reviewReason);
  const actions = allowedBankTransactionActions(t.status, can);
  // Đã ghi: khách là khách của phiếu thu, nằm ở "Ghi vào"; chưa ghi: khách hệ thống đoán, nằm ở đây (K2)
  const applied = t.status === "APPLIED";

  return (
    <div className="surface-soft surface-compact space-y-5">
      <ObjectHeader
        name={`${L.pageTitle} ${formatMoney(t.amount, t.currency)}`}
        status={<BankTransactionStatusDot status={t.status} />}
        actions={<BankTransactionActions transaction={t} actions={actions} />}
      />
      {/* Chỉ câu tiếng Việt dịch từ mã lý do — `reviewNote` là chữ tiếng Anh của hệ thống, không hiện (bo-26) */}
      {t.status === "NEEDS_REVIEW" && reason && (
        <Notice tone="warning">
          <p className="font-medium">{reason}</p>
        </Notice>
      )}
      {/* K2: mọi dữ kiện của ngân hàng có nhãn — mã SePay không còn đứng trơ ở đầu trang */}
      <DetailPanel title="Giao dịch">
        <FactGrid columns={applied ? 4 : 3}>
          <Fact label="Số tiền">{formatMoney(t.amount, t.currency)}</Fact>
          <Fact label="Thời điểm ngân hàng ghi">
            {t.transactionAt ? formatDateTime(t.transactionAt) : DASH}
          </Fact>
          <Fact label={L.sepayId} mono>
            {t.providerTransactionId ?? DASH}
          </Fact>
          <Fact label="Mã tham chiếu ngân hàng" mono>
            {t.bankReference ?? DASH}
          </Fact>
          <Fact label="Tài khoản nhận" mono>
            {t.accountNumber ?? DASH}
          </Fact>
          <Fact label={L.source}>{L.sources[t.source] ?? t.source}</Fact>
          <Fact label="Mã thanh toán" mono>
            {t.paymentCode ?? DASH}
          </Fact>
          <Fact label="Nhận lúc">{formatDateTime(t.receivedAt)}</Fact>
          {!applied && (
            <Fact label="Khách (gợi ý)">
              {t.customerName ?? t.customerCode ?? DASH}
              {t.customerName && t.customerCode && (
                <span className={`${MONO} text-ink-tertiary block font-normal`}>
                  {t.customerCode}
                </span>
              )}
            </Fact>
          )}
        </FactGrid>
        <p className={`${MONO} text-ink-primary mt-4 text-[0.8125rem] break-words`}>
          <span className="text-ink-tertiary font-sans">Nội dung: </span>
          {t.content ?? DASH}
        </p>
      </DetailPanel>
      <BankEvidence transaction={t} />
      {actions.includes("assign") && <MatchingInstallments transaction={t} />}
      {/* Kế hoạch v2 FE-4b: gợi ý khớp của trợ lý, cùng điều kiện; không truyền khe → không vẽ gì */}
      {actions.includes("assign") && suggestionSlot && (
        <SuggestionSlotHost transaction={t} slot={suggestionSlot} />
      )}
      {/* Đã ghi: người ghi, lúc ghi nằm ở "Ghi vào" (BankEvidence) */}
      {t.status === "IGNORED" && (
        <DetailPanel title="Kết quả">
          <FactGrid>
            <Fact label="Người xử lý">
              {t.automatic ? L.automatic : (t.reviewedByName ?? DASH)}
            </Fact>
            <Fact label="Lúc">
              {t.reviewedAt || t.decidedAt
                ? formatDateTime(t.reviewedAt ?? t.decidedAt ?? "")
                : DASH}
            </Fact>
            {t.ignoreReason && <Fact label="Lý do bỏ qua">{t.ignoreReason}</Fact>}
          </FactGrid>
        </DetailPanel>
      )}
      <BankRaw id={t.id} />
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
