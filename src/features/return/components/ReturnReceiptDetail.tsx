"use client";

import { useState } from "react";

import { RETURN_RECEIPT_LABELS } from "@/constants/labels-return";
import { GOODS_RECEIPT_PERMISSIONS } from "@/constants/permissions";
import { RETURN_ROUTES } from "@/constants/returns";
import { useAuthStore } from "@/lib/auth/auth-store";
import { useCan, usePermissionChecker } from "@/lib/auth/components/Can";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";
import { useBreadcrumbLabel } from "@/lib/store/use-breadcrumb-labels";
import { LoadErrorState } from "@/components/backoffice/LoadErrorState";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { PageSkeleton } from "@/components/shared/PageSkeleton";

import { returnErrorMessage } from "../errors";
import { allowedReturnReceiptActions, returnReceiptConfirmBlock } from "../lifecycle";
import {
  useCancelReturnReceipt,
  useConfirmReturnReceipt,
  useRemoveReturnCarton,
} from "../mutations";
import { useReturnReceipt } from "../queries";
import { rmaReceiving } from "../receiving";

import { RETURN_RECEIPT_COPY } from "./primitives";
import { ReturnCartonScan } from "./ReturnCartonScan";
import { ReturnCartonTables } from "./ReturnCartonTables";
import { ReturnLooseLines } from "./ReturnLooseLines";
import { ReturnReceiptHeader, ReturnReceiptProfile } from "./ReturnReceiptObjectPage";
import { RmaReceivingPanel } from "./RmaReceivingPanel";

const L = RETURN_RECEIPT_LABELS;
const D = L.detail;

/** Link quay lại ở màn lỗi / không có quyền — trang chi tiết không có nút quay lại (breadcrumb đã có). */
interface BackLink {
  href: string;
}

function Content({ id, back: backLink }: { id: string; back?: BackLink }) {
  const canRead = useCan(GOODS_RECEIPT_PERMISSIONS.read);
  const can = usePermissionChecker();
  const userId = useAuthStore((state) => state.user?.userId ?? null);
  const query = useReturnReceipt(id, { enabled: canRead });
  useBreadcrumbLabel(id, query.data?.number);
  const [open, setOpen] = useState<"confirm" | "cancel" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const confirm = useConfirmReturnReceipt();
  const cancel = useCancelReturnReceipt();
  const remove = useRemoveReturnCarton();
  const back = { href: backLink?.href ?? RETURN_ROUTES.receipts.list };
  if (!canRead)
    return <LoadErrorState error={null} kind="no-read" copy={RETURN_RECEIPT_COPY} back={back} />;
  if (query.isError)
    return (
      <LoadErrorState
        error={query.error}
        copy={RETURN_RECEIPT_COPY}
        back={back}
        onRetry={() => void query.refetch()}
      />
    );
  if (query.isPending) return <PageSkeleton variant="detail" />;
  const receipt = query.data;
  // UI-only — Backend phải re-check (`procurement-goods-receipts:UPDATE`, phiếu DRAFT)
  const actions = allowedReturnReceiptActions(receipt, can);
  // WF-05 Q-18: phiếu có thùng mở / hàng lẻ — chỉ Quản lý kho, khác người đếm (BE kiểm lại)
  const confirmBlock = actions.includes("confirm")
    ? returnReceiptConfirmBlock(receipt, can, userId)
    : null;
  const close = () => {
    setOpen(null);
    setError(null);
  };
  const onError = (failure: unknown) => setError(returnErrorMessage(failure));
  // Phiếu của yêu cầu trả hàng: nhận theo số lượng SKU đã duyệt; chuyến hoàn về (RTO) hoặc BE cũ: đối chiếu theo thùng
  const progress = rmaReceiving(receipt);

  return (
    // Object page ERP (backoffice-erp-ui B10–B16): header đối tượng → khung hồ sơ → quét / đối chiếu / hàng lẻ hiện thẳng
    <div className="surface-soft surface-compact">
      <ReturnReceiptHeader
        receipt={receipt}
        actions={actions}
        confirmBlock={confirmBlock}
        onConfirm={() => setOpen("confirm")}
        onCancel={() => setOpen("cancel")}
      />
      <ReturnReceiptProfile receipt={receipt} />
      <div className="space-y-5">
        {progress ? (
          <RmaReceivingPanel
            receipt={receipt}
            progress={progress}
            canScan={actions.includes("scan")}
          />
        ) : (
          actions.includes("scan") && (
            <ReturnCartonScan receiptId={receipt.id} expectedCartons={receipt.expectedCartons} />
          )
        )}
        <ReturnCartonTables
          receipt={receipt}
          byUnits={progress !== null}
          destinationEditable={actions.includes("scan")}
          removing={remove.isPending}
          onRemove={
            actions.includes("remove") ? (lpn) => remove.mutate({ id: receipt.id, lpn }) : undefined
          }
        />
        <ReturnLooseLines receipt={receipt} editable={actions.includes("loose")} />
      </div>
      <ConfirmDialog
        open={open === "confirm"}
        onOpenChange={(next) => !next && close()}
        title={D.confirmTitle}
        description={D.confirmDescription}
        confirmLabel={D.confirm}
        closeOnConfirm={false}
        loading={confirm.isPending}
        error={error}
        onConfirm={() => confirm.mutate({ id: receipt.id }, { onSuccess: close, onError })}
      />
      <ConfirmDialog
        open={open === "cancel"}
        onOpenChange={(next) => !next && close()}
        title={D.cancelTitle}
        description={D.cancelDescription}
        confirmLabel={D.cancel}
        variant="danger"
        closeOnConfirm={false}
        loading={cancel.isPending}
        error={error}
        onConfirm={() => cancel.mutate({ id: receipt.id }, { onSuccess: close, onError })}
      />
    </div>
  );
}

/**
 * Một phiếu nhập hàng hoàn: quét LPN vào phiếu nháp (thùng đã mở kèm số đếm thực tế), ghi hàng lẻ không nhãn (phiếu
 * của yêu cầu trả hàng), đối chiếu với thùng của nguồn, xác nhận hoặc huỷ (docs 03 §4.2 bước 10–12, BR-05, BR-14).
 * WF-05 Q-18: thùng đã mở và hàng lẻ không nhập tồn; phiếu có chúng do Quản lý kho xác nhận, khác người đếm.
 * Xác nhận: thùng về tồn cách ly; yêu cầu trả hàng sang RECEIVED khi đã về đủ số đã duyệt, về một phần thì vẫn
 * AWAITING_RETURN (một lần hàng về) để Sale bấm "Đã nhận đủ hàng" (WF-05 TH-3, TH-4).
 */
export function ReturnReceiptDetail({ id, back }: { id: string; back?: BackLink }) {
  return (
    <PermissionBoundary permissions={[GOODS_RECEIPT_PERMISSIONS.viewPage]}>
      <Content id={id} back={back} />
    </PermissionBoundary>
  );
}
