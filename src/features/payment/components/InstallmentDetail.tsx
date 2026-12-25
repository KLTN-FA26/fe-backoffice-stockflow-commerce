"use client";

import { useState } from "react";
import { Landmark, ListOrdered, ReceiptText, Users } from "lucide-react";

import { PAYMENT_LABELS } from "@/constants/labels-payment";
import {
  PAYMENT_INSTALLMENT_PERMISSIONS,
  PAYMENT_RECEIPT_PERMISSIONS,
  PAYMENT_ROUTES,
  RECEIVABLES_REPORT_PERMISSIONS,
} from "@/constants/payment";
import { BUSINESS_DOCUMENT_PATHS } from "@/lib/api/business-documents";
import { useCan, usePermissionChecker } from "@/lib/auth/components/Can";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";
import { useBreadcrumbLabel } from "@/lib/store/use-breadcrumb-labels";
import { DocumentDownloadButton } from "@/components/backoffice/DocumentDownloadButton";
import { LoadErrorState } from "@/components/backoffice/LoadErrorState";
import { RelatedConversationLink } from "@/components/backoffice/RelatedConversationLink";
import { DetailSection } from "@/components/shared/DetailSection";
import { ActionTrigger, ObjectActions } from "@/components/shared/ObjectActions";
import { ObjectHeader } from "@/components/shared/ObjectPage";
import { PageSkeleton } from "@/components/shared/PageSkeleton";

import { receiptReferenceLabel } from "../credit-selectors";
import { allowedInstallmentActions } from "../lifecycle";
import { useInstallment } from "../queries";
import { installmentTitle } from "../selectors";
import { INSTALLMENT_COPY } from "./copy";
import { InstallmentStatusCell } from "./installment-columns";
import { CodeLink, DateCell, MoneyCell, ReceiptStatusDot } from "./primitives";
import { InstallmentInfoCard } from "./InstallmentInfoCard";
import { useRecordedReceipt } from "./ReceiptRecordedNotice";
import { RecordReceiptDialog } from "./RecordReceiptDialog";

const L = PAYMENT_LABELS.detail;

function InstallmentDetailContent({ id }: { id: string }) {
  const canRead = useCan(PAYMENT_INSTALLMENT_PERMISSIONS.read);
  const can = usePermissionChecker();
  const query = useInstallment(id, { enabled: canRead });
  useBreadcrumbLabel(id, query.data?.contractNumber);
  const [recording, setRecording] = useState(false);
  const recorded = useRecordedReceipt();
  const back = { href: PAYMENT_ROUTES.installments.list };
  if (!canRead)
    return <LoadErrorState error={null} kind="no-read" copy={INSTALLMENT_COPY} back={back} />;
  if (query.isError)
    return (
      <LoadErrorState
        error={query.error}
        copy={INSTALLMENT_COPY}
        back={back}
        onRetry={() => void query.refetch()}
      />
    );
  if (query.isPending) return <PageSkeleton variant="detail" />;
  const i = query.data;
  const canRecord = allowedInstallmentActions(i, can).includes("recordReceipt");

  return (
    // Cùng kiểu đầu trang với phiếu thu (backoffice-erp-ui mục 10–11): số hợp đồng lớn, trạng thái và tên đợt ngay dưới, việc
    // chính bên phải, khung hồ sơ, rồi các phiếu thu. Không nút quay lại — breadcrumb dẫn về danh sách.
    <div className="surface-soft surface-compact">
      {/* Reminding the customer is a message in the chat: one press from the installment that is late */}
      <RelatedConversationLink target={{ kind: "CUSTOMER", id: i.customerId }} />
      <ObjectHeader
        name={i.contractNumber}
        // Ở bảng, "Quá hạn N ngày" nằm dưới trạng thái; ở đầu trang cả hai trên một dòng
        status={
          <span className="*:flex-row *:items-center *:gap-x-3">
            <InstallmentStatusCell row={i} />
          </span>
        }
        meta={<span>{installmentTitle(i)}</span>}
        actions={
          <ObjectActions
            split
            menuLabel={L.moreActions}
            hasMenu
            primary={
              canRecord && (
                <ActionTrigger
                  icon={ReceiptText}
                  label={PAYMENT_LABELS.receipts.createAction}
                  onClick={() => setRecording(true)}
                />
              )
            }
          >
            <ActionTrigger
              icon={ListOrdered}
              label={L.viewOrder}
              href={PAYMENT_ROUTES.installments.ofOrder(i.orderId)}
            />
            <ActionTrigger
              icon={Users}
              label={L.viewCustomer}
              href={PAYMENT_ROUTES.installments.byCustomer(i.customerId)}
            />
            {can(RECEIVABLES_REPORT_PERMISSIONS.viewPage) && (
              <ActionTrigger
                icon={Landmark}
                label={PAYMENT_LABELS.order.customerDebt}
                href={PAYMENT_ROUTES.receivablesOf(i.customerId)}
              />
            )}
          </ObjectActions>
        }
      />
      <div className="mb-5 empty:hidden">{recorded.notice}</div>
      <InstallmentInfoCard installment={i} />
      <DetailSection title={L.receiptsTitle} icon={ReceiptText}>
        {(i.receipts ?? []).length === 0 ? (
          <p className="text-ink-tertiary text-[0.8125rem]">{L.noReceipts}</p>
        ) : (
          <ul className="divide-y divide-(--table-line) text-[0.8125rem]">
            {(i.receipts ?? []).map((receipt) => (
              <li
                key={receipt.receiptId}
                className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2"
              >
                {/* Sale xem đợt nhưng không mở được phiếu thu (payment-receipts:VIEW_PAGE): chỉ hiện mã, không dẫn
                    tới trang sẽ bị chặn (HOP-DONG-API-1 §E11). UI-only — BE kiểm lại. */}
                <CodeLink
                  href={PAYMENT_ROUTES.receipts.detail(receipt.receiptId)}
                  permission={PAYMENT_RECEIPT_PERMISSIONS.viewPage}
                >
                  {receiptReferenceLabel(receipt)}
                </CodeLink>
                <DateCell iso={receipt.receivedOn} />
                <MoneyCell amount={receipt.amount} currency={i.currency} />
                <ReceiptStatusDot status={receipt.status} />
                {/* BE feat/business-documents #5 — phiếu đã huỷ không có phiếu xác nhận (404) */}
                {receipt.status === "RECORDED" && (
                  <span className="ml-auto">
                    <DocumentDownloadButton
                      kind="paymentConfirmation"
                      size="xs"
                      label={PAYMENT_LABELS.receipts.confirmationPdf}
                      path={BUSINESS_DOCUMENT_PATHS.paymentConfirmation(
                        i.installmentId,
                        receipt.receiptId,
                      )}
                    />
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </DetailSection>
      <RecordReceiptDialog
        installment={recording ? i : null}
        onClose={() => setRecording(false)}
        onRecorded={recorded.onRecorded}
      />
    </div>
  );
}

/** Chi tiết một đợt thanh toán kèm các phiếu thu đã trả cho nó (kể cả phiếu đã huỷ). */
export function InstallmentDetail({ id }: { id: string }) {
  return (
    <PermissionBoundary permissions={[PAYMENT_INSTALLMENT_PERMISSIONS.viewPage]}>
      <InstallmentDetailContent id={id} />
    </PermissionBoundary>
  );
}
