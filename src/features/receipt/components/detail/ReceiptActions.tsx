"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, PackageCheck, XCircle } from "lucide-react";

import {
  PUTAWAY_TASK_PERMISSIONS,
  RECEIPT_COUNT_LABELS,
  RECEIPT_STATUS,
  UI_LABELS,
} from "@/constants";
import { STATUS_LABEL_VI } from "@/lib/domain/status-map";
import { usePermissionChecker } from "@/lib/auth";
import { allowedReceiptActions, isReceiptTerminal } from "@/features/receipt/lifecycle";
import { useCancelGoodsReceipt, useConfirmGoodsReceipt } from "@/features/receipt/mutations";
import { putawayHrefOfReceipt } from "@/features/receipt/next-step";
import { handoverTotals, isLegacyPurchaseReceipt } from "@/features/receipt/selectors";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { Button } from "@/components/ui/button";

import { ReceiptLabelsButton } from "../cartons/ReceiptLabelsButton";

import type { ReceiptActionCode } from "@/features/receipt/lifecycle";
import type { GoodsReceipt } from "@/features/receipt/types";

const LABEL = UI_LABELS.receipt;
const ACTION_CLASS = "h-(--action-h) rounded-(--action-radius) px-(--action-px) text-[0.8125rem]";
const PRIMARY_CLASS = `bg-brand text-ink-inverse hover:bg-brand-hover hover:text-ink-inverse ${ACTION_CLASS}`;

/** Câu thay cho nút khi phiếu không còn thao tác cấp phiếu nào với người dùng này. */
function noActionText(receipt: GoodsReceipt): string | null {
  if (isReceiptTerminal(receipt.status))
    return `${STATUS_LABEL_VI[receipt.status]} — không còn thao tác.`;
  // Chờ cất: trạng thái + nút "Đi cất hàng của phiếu" đã đủ, không lặp câu
  if (receipt.status === RECEIPT_STATUS.IN_PUTAWAY) return null;
  if (isLegacyPurchaseReceipt(receipt)) return LABEL.legacyPurchase.confirmNote;
  return LABEL.noActions.viewOnly;
}

/** Đếm ít hơn số bàn giao → nói rõ phần thiếu trước khi chốt (BE báo Điều phối sản xuất in bù). */
function confirmDescription(receipt: GoodsReceipt): string {
  const { handedOver, counted } = handoverTotals(receipt);
  return counted < handedOver
    ? RECEIPT_COUNT_LABELS.handover.confirmShort(counted, handedOver)
    : LABEL.confirmDialog.confirmDescription(receipt.number);
}

/**
 * Việc của phiếu ở bên phải đầu trang (backoffice-erp-ui B10), một nút chính là việc cần làm tiếp: đếm xong thì "Xác nhận
 * nhập kho" (chưa đếm / chưa lưu thì nút chính là "Lưu kiểm đếm" ở form), chờ cất thì "Đi cất hàng của phiếu". "Huỷ phiếu"
 * (nguy hiểm) là nút viền đỏ cạnh bên. Theo `allowedReceiptActions` (không rải if/else). Mọi thao tác qua ConfirmDialog; đang
 * chạy → khoá nút, chặn bấm hai lần. Nút bị khoá vẫn hiện kèm lý do.
 */
export function ReceiptActions({
  receipt,
  countDirty = false,
}: {
  receipt: GoodsReceipt;
  /** Form kiểm đếm còn thay đổi chưa lưu → khoá "Xác nhận nhập kho". */
  countDirty?: boolean;
}) {
  const can = usePermissionChecker();
  const confirm = useConfirmGoodsReceipt();
  const cancel = useCancelGoodsReceipt();
  const [dialog, setDialog] = useState<ReceiptActionCode | null>(null);
  const actions = allowedReceiptActions(
    {
      status: receipt.status,
      lineCount: receipt.lines.length,
      receiptType: receipt.receiptType,
      countDirty,
    },
    can,
  );
  const pending = confirm.isPending || cancel.isPending;
  // Lỗi dữ liệu cũ đã được mutation tự tải lại (withStaleRefetch) — ở đây chỉ đóng dialog
  const callbacks = { onSuccess: () => setDialog(null), onError: () => setDialog(null) };
  const primary = actions.filter(({ action }) => !action.destructive);
  const danger = actions.filter(({ action }) => action.destructive);
  const reasons = actions.flatMap(({ disabledReason }) => (disabledReason ? [disabledReason] : []));
  const showPutaway =
    receipt.status === RECEIPT_STATUS.IN_PUTAWAY && can(PUTAWAY_TASK_PERMISSIONS.viewPage);

  return (
    <>
      <div className="flex flex-wrap items-center justify-end gap-2">
        {/* Docs 05 §4.2: xem nhiệm vụ cất hàng theo phiếu — chỉ khi phiếu đang chờ cất và người dùng vào được màn */}
        <ReceiptLabelsButton receipt={receipt} className={ACTION_CLASS} />
        {showPutaway && (
          <Button asChild className={PRIMARY_CLASS}>
            <Link href={putawayHrefOfReceipt(receipt)}>
              <PackageCheck className="size-3.5" /> {LABEL.noActions.openPutaway}
              {/* Sang màn cất hàng đã lọc theo phiếu (?receipt=) — chỉ thùng của phiếu này */}
              <ArrowRight className="size-3.5" />
            </Link>
          </Button>
        )}
        {primary.map(({ action, disabledReason }) => (
          <Button
            key={action.code}
            type="button"
            variant={disabledReason ? "outline" : "default"}
            disabled={pending || !!disabledReason}
            onClick={() => setDialog(action.code)}
            className={disabledReason ? ACTION_CLASS : PRIMARY_CLASS}
          >
            <CheckCircle2 className="size-3.5" /> {action.label}
          </Button>
        ))}
        {/* Huỷ phiếu hiện thẳng (không giấu trong "⋯") — vẫn qua ConfirmDialog */}
        {danger.map(({ action, disabledReason }) => (
          <Button
            key={action.code}
            type="button"
            variant="outline"
            disabled={pending || !!disabledReason}
            onClick={() => setDialog(action.code)}
            className={`border-danger/40 text-danger hover:text-danger hover:bg-danger/10 dark:hover:bg-danger/10 bg-transparent ${ACTION_CLASS}`}
          >
            <XCircle className="size-3.5" /> {action.label}
          </Button>
        ))}
      </div>
      {reasons.map((reason) => (
        <p key={reason} className="text-ink-tertiary max-w-sm text-xs lg:text-right">
          {reason}
        </p>
      ))}
      {actions.length === 0 && noActionText(receipt) && (
        <p className="text-ink-tertiary max-w-sm text-xs lg:text-right">{noActionText(receipt)}</p>
      )}
      <ConfirmDialog
        open={dialog === "confirm"}
        onOpenChange={(open) => !open && setDialog(null)}
        title={LABEL.action.confirm}
        description={confirmDescription(receipt)}
        confirmLabel={LABEL.action.confirm}
        variant="default"
        loading={confirm.isPending}
        closeOnConfirm={false}
        onConfirm={() => confirm.mutate(receipt.id, callbacks)}
      />
      <ConfirmDialog
        open={dialog === "cancel"}
        onOpenChange={(open) => !open && setDialog(null)}
        title={LABEL.confirmDialog.cancelTitle}
        description={LABEL.confirmDialog.cancelDescription(receipt.number)}
        confirmLabel={LABEL.action.cancel}
        variant="danger"
        loading={cancel.isPending}
        closeOnConfirm={false}
        onConfirm={() => cancel.mutate(receipt.id, callbacks)}
      />
    </>
  );
}
