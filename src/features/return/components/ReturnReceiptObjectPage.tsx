"use client";

import { CheckCheck, XCircle } from "lucide-react";

import { ADMIN_ROUTES } from "@/constants";
import { RETURN_RECEIPT_LABELS } from "@/constants/labels-return";
import { RETURN_RECEIPT_STATUS_BY_API, RETURN_ROUTES } from "@/constants/returns";
import { BUSINESS_DOCUMENT_PATHS } from "@/lib/api/business-documents";
import { STATUS_LABEL_VI } from "@/lib/domain/status-map";
import { DocumentDownloadButton } from "@/components/backoffice/DocumentDownloadButton";
import {
  LifecycleSteps,
  ObjectHeader,
  ProfileFact,
  ProfileFrame,
} from "@/components/shared/ObjectPage";
import { RowActionsMenu } from "@/components/shared/RowActionsMenu";
import { Button } from "@/components/ui/button";

import { returnReceiptVoucherReady } from "../lifecycle";

import { CodeLink, ReturnReceiptStatusDot, When } from "./primitives";

import type { ReturnReceiptAction, ReturnReceiptConfirmBlock } from "../lifecycle";
import type { ReturnReceipt } from "../types";

const L = RETURN_RECEIPT_LABELS;
const D = L.detail;
const S = RETURN_RECEIPT_STATUS_BY_API;
const MONO = "font-[family-name:var(--font-mono)]";

/**
 * Đầu trang (backoffice-erp-ui B10): số phiếu lớn, id rút gọn, trạng thái; bên phải tải 01-VT + "Xác nhận nhập" (việc
 * chính), "Huỷ phiếu" (nguy hiểm) gom vào menu "⋯". Nút chỉ hiện theo `allowedReturnReceiptActions` của trang.
 */
export function ReturnReceiptHeader({
  receipt,
  actions,
  confirmBlock,
  onConfirm,
  onCancel,
}: {
  receipt: ReturnReceipt;
  actions: readonly ReturnReceiptAction[];
  confirmBlock: ReturnReceiptConfirmBlock | null;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const buttons = (
    <div className="flex flex-wrap items-center justify-end gap-2">
      {returnReceiptVoucherReady(receipt) && (
        <DocumentDownloadButton
          kind="returnReceiptVoucher"
          path={BUSINESS_DOCUMENT_PATHS.returnReceiptVoucher(receipt.id)}
        />
      )}
      {actions.includes("confirm") && (
        <Button
          size="sm"
          disabled={confirmBlock !== null}
          aria-describedby={confirmBlock ? "rr-confirm-block" : undefined}
          onClick={onConfirm}
        >
          <CheckCheck className="size-3.5" /> {D.confirm}
        </Button>
      )}
      <RowActionsMenu
        label={D.moreActions(receipt.number)}
        actions={
          actions.includes("cancel")
            ? [{ label: D.cancel, icon: XCircle, danger: true, onSelect: onCancel }]
            : []
        }
      />
    </div>
  );
  return (
    <ObjectHeader
      name={receipt.number}
      status={<ReturnReceiptStatusDot status={receipt.status} />}
      actions={
        <>
          {buttons}
          {confirmBlock && (
            <p
              id="rr-confirm-block"
              className="text-ink-secondary max-w-sm text-[0.8125rem] lg:text-right"
            >
              {D[confirmBlock]}
            </p>
          )}
        </>
      }
    />
  );
}

/** Phiếu hàng hoàn chỉ đi DRAFT → CLOSED; CANCELLED là nhánh rẽ — dừng ở bước 2 (không tô xanh như đã xong). */
function lifecycleOf(status: ReturnReceipt["status"]) {
  const end = status === "CANCELLED" ? S.CANCELLED : S.CLOSED;
  const steps = [STATUS_LABEL_VI[S.DRAFT], STATUS_LABEL_VI[end]];
  const current = status === "DRAFT" ? 0 : status === "CLOSED" ? steps.length : 1;
  return { steps, current };
}

/** Khung hồ sơ (B11): vòng đời → 8 ô thông số → ghi chú. Số thùng / hàng lẻ đếm từ dữ liệu BE trả về. */
export function ReturnReceiptProfile({ receipt }: { receipt: ReturnReceipt }) {
  const { steps, current } = lifecycleOf(receipt.status);
  return (
    <ProfileFrame
      label={D.profile}
      head={<LifecycleSteps label={D.lifecycle} steps={steps} current={current} />}
      footer={
        receipt.note ? (
          <p className="text-ink-secondary text-[0.8125rem]">
            <span className="text-ink-tertiary">{D.note}: </span>
            {receipt.note}
          </p>
        ) : undefined
      }
    >
      <ProfileFact label={D.source}>
        {receipt.returnRequestId ? (
          <CodeLink href={RETURN_ROUTES.detail(receipt.returnRequestId)}>
            {L.source.rma(receipt.rmaNumber ?? "")}
          </CodeLink>
        ) : // #286: mã chuyến BE kèm sẵn; thiếu mã → nhãn trung tính, không hiện UUID
        receipt.shipmentCode ? (
          L.source.shipment(receipt.shipmentCode)
        ) : (
          L.source.shipmentUnknown
        )}
      </ProfileFact>
      <ProfileFact label={D.order}>
        {receipt.orderId ? (
          <CodeLink href={ADMIN_ROUTES.orders.detail(receipt.orderId)}>
            {receipt.orderNumber ?? receipt.orderId}
          </CodeLink>
        ) : (
          "—"
        )}
      </ProfileFact>
      <ProfileFact label={receipt.returnsToDispatchOrigin ? D.returnLocation : D.quarantine}>
        {receipt.returnsToDispatchOrigin ? (
          D.dispatchOrigin
        ) : (
          <span className={MONO}>{receipt.quarantineLocationCode ?? "—"}</span>
        )}
      </ProfileFact>
      <ProfileFact label={D.receivedAt}>
        <When iso={receipt.receivedAt} />
      </ProfileFact>
      <ProfileFact label={D.confirmedAt}>
        <When iso={receipt.closedAt ?? receipt.confirmedAt} />
      </ProfileFact>
      <ProfileFact label={D.scanned}>
        <span className={`${MONO} tabular-nums`}>{receipt.cartons.length}</span>
      </ProfileFact>
      <ProfileFact label={D.expected}>
        <span className={`${MONO} tabular-nums`}>{receipt.expectedCartons.length}</span>
      </ProfileFact>
      <ProfileFact label={D.loose.title}>
        <span className={`${MONO} tabular-nums`}>{(receipt.looseLines ?? []).length}</span>
      </ProfileFact>
    </ProfileFrame>
  );
}
