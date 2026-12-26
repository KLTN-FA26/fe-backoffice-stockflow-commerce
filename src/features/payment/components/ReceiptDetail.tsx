"use client";

import { useState } from "react";
import Link from "next/link";
import { Ban, Landmark, ListOrdered } from "lucide-react";

import { ADMIN_ROUTES, ORDER_PERMISSIONS } from "@/constants";
import { BANK_TRANSACTION_ROUTES } from "@/constants/bank-transaction";
import { PAYMENT_LABELS, PAYMENT_LIST_LABELS } from "@/constants/labels-payment";
import {
  PAYMENT_RECEIPT_PERMISSIONS,
  PAYMENT_ROUTES,
  RECEIVABLES_REPORT_PERMISSIONS,
} from "@/constants/payment";
import { BUSINESS_DOCUMENT_PATHS } from "@/lib/api/business-documents";
import { useCan, usePermissionChecker } from "@/lib/auth/components/Can";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";
import { formatDate, formatDateTime } from "@/lib/format/date";
import { useBreadcrumbLabel } from "@/lib/store/use-breadcrumb-labels";
import { CustomerName } from "@/components/backoffice/CustomerName";
import { DocumentDownloadButton } from "@/components/backoffice/DocumentDownloadButton";
import { LoadErrorState } from "@/components/backoffice/LoadErrorState";
import { DetailSection } from "@/components/shared/DetailSection";
import { ActionTrigger, ObjectActions } from "@/components/shared/ObjectActions";
import {
  ObjectHeader,
  ProfileFact,
  ProfileFrame,
  rowFillSpans,
} from "@/components/shared/ObjectPage";
import { PageSkeleton } from "@/components/shared/PageSkeleton";

import { receiptReferenceLabel } from "../credit-selectors";
import { allowedReceiptActions, receiptVoidBlock } from "../lifecycle";
import { useReceipt } from "../queries";
import { installmentMilestoneLabel, installmentTitle, isAutomaticReceipt } from "../selectors";

import { OffsetCreditFact } from "./credits/OffsetCreditFact";
import { RECEIPT_COPY } from "./copy";
import {
  AutomaticReceiptBadge,
  CodeLink,
  InfoRow,
  MoneyCell,
  MoneyFact,
  OffsetReceiptBadge,
  ReceiptStatusDot,
} from "./primitives";
import { VoidReceiptDialog } from "./VoidReceiptDialog";

import type { ReactNode } from "react";

const R = PAYMENT_LABELS.receipts;
const C = PAYMENT_LABELS.columns;

function ReceiptDetailContent({ id }: { id: string }) {
  const canRead = useCan(PAYMENT_RECEIPT_PERMISSIONS.read);
  const can = usePermissionChecker();
  const query = useReceipt(id, { enabled: canRead });
  useBreadcrumbLabel(id, query.data ? receiptReferenceLabel(query.data) : undefined);
  const [voiding, setVoiding] = useState(false);
  const back = { href: PAYMENT_ROUTES.receipts.list };
  if (!canRead)
    return <LoadErrorState error={null} kind="no-read" copy={RECEIPT_COPY} back={back} />;
  if (query.isError)
    return (
      <LoadErrorState
        error={query.error}
        copy={RECEIPT_COPY}
        back={back}
        onRetry={() => void query.refetch()}
      />
    );
  if (query.isPending) return <PageSkeleton variant="detail" />;
  const receipt = query.data;
  const canVoid = allowedReceiptActions(receipt, can).includes("voidReceipt");
  const canOpenDebt = can(RECEIVABLES_REPORT_PERMISSIONS.viewPage);
  // WF-05 Q-20: BE nói trước phiếu không huỷ được → không hiện nút, nói lý do bằng tiếng Việt
  const voidBlock = receiptVoidBlock(receipt, can);

  const facts: [string, ReactNode][] = [
    [
      C.customer,
      <CustomerName
        key="customer"
        id={receipt.customerId}
        name={receipt.customerName}
        code={receipt.customerCode}
      />,
    ],
    [
      C.receivedOn,
      <span key="received" className="tabular-nums">
        {formatDate(receipt.receivedOn)}
      </span>,
    ],
    [R.total, <MoneyFact key="total" amount={receipt.amount} currency={receipt.currency} />],
    [
      C.recordedAt,
      <span key="recorded" className="tabular-nums">
        {formatDateTime(receipt.recordedAt)}
      </span>,
    ],
    // R5-8: tên người lập / người huỷ khi BE gửi — không hiện id người dùng
    [PAYMENT_LIST_LABELS.recordedBy, receipt.recordedByName],
  ];
  const shownFacts = facts.filter(([, value]) => value);
  const spans = rowFillSpans(shownFacts.length);

  return (
    // Cùng kiểu đầu trang với báo giá (backoffice-erp-ui mục 10–11): mã lớn, trạng thái ngay dưới, khung hồ sơ, rồi các
    // mục. Không nút quay lại — breadcrumb.
    <div className="surface-soft surface-compact">
      <ObjectHeader
        name={receiptReferenceLabel(receipt)}
        status={<ReceiptStatusDot status={receipt.status} />}
        meta={
          <>
            {isAutomaticReceipt(receipt) && <AutomaticReceiptBadge />}
            {receipt.kind === "OFFSET" && <OffsetReceiptBadge />}
          </>
        }
        actions={
          <ObjectActions menuLabel={R.moreActions} hasMenu={canVoid || canOpenDebt}>
            {canOpenDebt && (
              <ActionTrigger
                icon={Landmark}
                label={PAYMENT_LABELS.order.customerDebt}
                href={PAYMENT_ROUTES.receivablesOf(receipt.customerId)}
              />
            )}
            {canVoid && (
              <ActionTrigger
                icon={Ban}
                label={R.voidAction}
                danger
                onClick={() => setVoiding(true)}
              />
            )}
          </ObjectActions>
        }
      />
      <ProfileFrame
        label={PAYMENT_LIST_LABELS.generalTitle}
        footer={
          receipt.note ? (
            <p className="text-ink-primary text-sm whitespace-pre-line">
              <span className="text-ink-secondary">{R.note}: </span>
              {receipt.note}
            </p>
          ) : undefined
        }
      >
        {shownFacts.map(([label, value], index) => (
          <ProfileFact key={label} label={label} span={spans[index]}>
            {value}
          </ProfileFact>
        ))}
      </ProfileFrame>
      <div className="space-y-5">
        {receipt.kind === "OFFSET" && receipt.customerCreditId && (
          <dl className="grid grid-cols-[minmax(140px,auto)_1fr] gap-x-4 gap-y-2 text-[0.8125rem]">
            <OffsetCreditFact creditId={receipt.customerCreditId} />
          </dl>
        )}
        {receipt.status === "VOIDED" && (
          <DetailSection title={R.voidInfo} icon={Ban}>
            <dl className="grid grid-cols-[minmax(140px,auto)_1fr] gap-x-4 gap-y-2 text-[0.8125rem]">
              {receipt.voidedByName && <InfoRow label={R.voidedBy}>{receipt.voidedByName}</InfoRow>}
              {receipt.voidedAt && (
                <InfoRow label={R.voidedAt}>{formatDateTime(receipt.voidedAt)}</InfoRow>
              )}
              {receipt.voidReason && (
                <InfoRow label={R.voidReason}>
                  <span className="whitespace-pre-line">{receipt.voidReason}</span>
                </InfoRow>
              )}
            </dl>
          </DetailSection>
        )}
        {voidBlock && (
          <div role="note" className="space-y-1 text-[0.8125rem]">
            <h2 className="text-ink-primary font-semibold">{R.voidBlockedTitle}</h2>
            <p className="text-ink-secondary">
              {R.voidBlockedBy[voidBlock] ?? R.voidBlockedUnknown(voidBlock)}
            </p>
          </div>
        )}
        {receipt.bankTransaction && (
          <DetailSection title={R.bankTransactionTitle} icon={Landmark}>
            <dl className="grid grid-cols-[minmax(140px,auto)_1fr] gap-x-4 gap-y-2 text-[0.8125rem]">
              <InfoRow label={R.bankProviderId}>
                <span className="font-mono">
                  {receipt.bankTransaction.providerTransactionId ?? "—"}
                </span>
              </InfoRow>
              <InfoRow label={R.bankReference}>
                <span className="font-mono">{receipt.bankTransaction.bankReference ?? "—"}</span>
              </InfoRow>
              <InfoRow label={R.bankGateway}>{receipt.bankTransaction.gateway ?? "—"}</InfoRow>
              {receipt.bankTransaction.transactionAt && (
                <InfoRow label={R.bankTransactionAt}>
                  {formatDateTime(receipt.bankTransaction.transactionAt)}
                </InfoRow>
              )}
              <InfoRow label={R.bankOpen}>
                <CodeLink fact href={BANK_TRANSACTION_ROUTES.detail(receipt.bankTransaction.id)}>
                  {receipt.bankTransaction.bankReference ??
                    receipt.bankTransaction.providerTransactionId ??
                    R.bankOpen}
                </CodeLink>
              </InfoRow>
            </dl>
          </DetailSection>
        )}
        <DetailSection title={R.lines} icon={ListOrdered}>
          <ul className="divide-y divide-(--table-line) text-[0.8125rem]">
            {receipt.lines.map((line) => (
              <li
                key={line.installmentId}
                className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2"
              >
                {line.contractNumber && line.orderId ? (
                  <CodeLink
                    href={ADMIN_ROUTES.orders.contract(line.orderId)}
                    permission={ORDER_PERMISSIONS.viewPage}
                  >
                    {line.contractNumber}
                  </CodeLink>
                ) : (
                  // Không có số hợp đồng → nhãn trung tính, không mảnh UUID (BO-UX-6)
                  <span>{line.contractNumber ?? PAYMENT_LIST_LABELS.unknownContract}</span>
                )}
                <Link
                  href={PAYMENT_ROUTES.installments.detail(line.installmentId)}
                  className="text-accent-text font-medium hover:underline"
                >
                  {line.seq != null
                    ? installmentTitle({ ...line, seq: line.seq })
                    : R.openInstallment}
                </Link>
                {line.milestone && (
                  <span className="text-ink-secondary">
                    {installmentMilestoneLabel({ milestone: line.milestone, name: line.name })}
                  </span>
                )}
                {line.orderId && line.orderNumber && (
                  <CodeLink
                    href={ADMIN_ROUTES.orders.payment(line.orderId)}
                    permission={ORDER_PERMISSIONS.viewPage}
                  >
                    {line.orderNumber}
                  </CodeLink>
                )}
                <span className="ml-auto">
                  <MoneyCell amount={line.amount} currency={receipt.currency} />
                </span>
                {/* BE feat/business-documents #5: một phiếu xác nhận cho mỗi đợt phiếu trả */}
                {receipt.status === "RECORDED" && (
                  <DocumentDownloadButton
                    kind="paymentConfirmation"
                    size="xs"
                    label={R.confirmationPdf}
                    path={BUSINESS_DOCUMENT_PATHS.paymentConfirmation(
                      line.installmentId,
                      receipt.receiptId,
                    )}
                  />
                )}
              </li>
            ))}
          </ul>
        </DetailSection>
      </div>
      <VoidReceiptDialog receipt={voiding ? receipt : null} onClose={() => setVoiding(false)} />
    </div>
  );
}

/** Chi tiết phiếu thu và các đợt nó trả; huỷ phiếu ghi sai tại đây (docs 15 §4.4, BR-04). */
export function ReceiptDetail({ id }: { id: string }) {
  return (
    <PermissionBoundary permissions={[PAYMENT_RECEIPT_PERMISSIONS.viewPage]}>
      <ReceiptDetailContent id={id} />
    </PermissionBoundary>
  );
}
