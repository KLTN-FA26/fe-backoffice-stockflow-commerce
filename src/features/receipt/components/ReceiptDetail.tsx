"use client";

import { useState } from "react";

import {
  GOODS_RECEIPT_PERMISSIONS,
  RECEIPT_COUNT_LABELS,
  RECEIPT_STATUS,
  UI_LABELS,
} from "@/constants";
import { useCan, usePermissionChecker } from "@/lib/auth";
import { useBreadcrumbLabel } from "@/lib/store/use-breadcrumb-labels";
import { receiptCountGate } from "@/features/receipt/lifecycle";
import { useGoodsReceipt } from "@/features/receipt/queries";
import { isHandoverReceipt, isLegacyPurchaseReceipt } from "@/features/receipt/selectors";
import { Alert } from "@/components/shared/Alert";
import { DetailSection } from "@/components/shared/DetailSection";
import { ObjectHeader } from "@/components/shared/ObjectPage";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
import { StatusDot } from "@/components/shared/StatusDot";

import { ReceiptCountSection } from "./count/ReceiptCountSection";
import { HandoverTable } from "./detail/HandoverTable";
import { ReceiptActions } from "./detail/ReceiptActions";
import { ReceiptProfile } from "./detail/ReceiptInfo";
import { ReceiptLinesTable } from "./detail/ReceiptLinesTable";
import { ReceiptLoadError } from "./ReceiptLoadError";
import { ReceiptPermissionGate } from "./ReceiptPermissionGate";

import type { ReceiptStatus } from "@/constants";

const LABEL = UI_LABELS.receipt;

function linesDescription(status: ReceiptStatus, draftLike: boolean): string {
  if (status === RECEIPT_STATUS.CANCELLED) return LABEL.linesCancelledDescription;
  return draftLike ? LABEL.linesDraftDescription : LABEL.linesConfirmedDescription;
}

/**
 * Chi tiết phiếu dạng object page ERP (backoffice-erp-ui B10–B15): đầu trang (số phiếu, mã, trạng thái + việc chính bên
 * phải) → khung hồ sơ (vòng đời + thông số) → kiểm đếm → bảng dòng nhận hiện thẳng (không lồng khung). Không cột phải.
 */
function ReceiptDetailBody({ id }: { id: string }) {
  const canRead = useCan(GOODS_RECEIPT_PERMISSIONS.read);
  const query = useGoodsReceipt(id, { enabled: canRead });
  const [countDirty, setCountDirty] = useState(false);
  const [countFailed, setCountFailed] = useState(false);
  const can = usePermissionChecker();
  // Breadcrumb hiện số phiếu thay vì id (UUID của BE)
  useBreadcrumbLabel(id, query.data?.number);

  if (!canRead) return <ReceiptLoadError error={null} kind="no-read" />;
  if (query.isPending) return <PageSkeleton variant="detail" />;
  if (query.isError)
    return <ReceiptLoadError error={query.error} onRetry={() => void query.refetch()} />;
  const receipt = query.data;
  const draftLike =
    receipt.status === RECEIPT_STATUS.DRAFT || receipt.status === RECEIPT_STATUS.CANCELLED;
  // Phiếu nháp đang có bảng kiểm đếm nhập được → bảng dòng chỉ lặp lại số vừa lưu, ẩn đi. Không có quyền kiểm đếm
  // (chỉ xem) hoặc form không dựng được (lỗi tải Đơn sản xuất) thì vẫn hiện — đó là chỗ duy nhất thấy số đã đếm.
  const gate = receiptCountGate(receipt, can);
  const counting = !!gate && !gate.disabledReason && !countFailed;

  return (
    <div className="surface-soft surface-compact">
      <ObjectHeader
        name={receipt.number}
        statusInline
        status={<StatusDot domain="receipt" status={receipt.status} size="sm" withIcon />}
        actions={<ReceiptActions receipt={receipt} countDirty={countDirty} />}
      />
      <ReceiptProfile receipt={receipt} />
      <div className="space-y-5">
        {isLegacyPurchaseReceipt(receipt) && (
          // BE 4A-8: mua hàng đã bỏ — phiếu cũ chỉ còn đọc (và huỷ khi còn nháp)
          <Alert tone="info" title={LABEL.legacyPurchase.title}>
            {LABEL.legacyPurchase.description}
          </Alert>
        )}
        <ReceiptCountSection
          receipt={receipt}
          onDirtyChange={setCountDirty}
          onFailedChange={setCountFailed}
        />
        {/* Bảng kiểm đếm đã có cột Bàn giao — chỉ hiện bảng riêng khi không đếm ở đây */}
        {!counting && isHandoverReceipt(receipt) && (
          <DetailSection bare title={RECEIPT_COUNT_LABELS.handover.title}>
            <HandoverTable receipt={receipt} />
          </DetailSection>
        )}
        {!counting && (
          <DetailSection
            bare
            title={draftLike ? LABEL.linesDraftTitle : LABEL.linesConfirmedTitle}
            actions={
              <span className="text-ink-tertiary text-xs">
                {linesDescription(receipt.status, draftLike)}
              </span>
            }
          >
            <ReceiptLinesTable receipt={receipt} draft={draftLike} />
          </DetailSection>
        )}
      </div>
    </div>
  );
}

export function ReceiptDetail({ id }: { id: string }) {
  return (
    <ReceiptPermissionGate permissions={[GOODS_RECEIPT_PERMISSIONS.viewPage]}>
      <ReceiptDetailBody id={id} />
    </ReceiptPermissionGate>
  );
}
