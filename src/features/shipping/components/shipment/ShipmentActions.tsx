"use client";

import { Fragment, useState } from "react";
import { CheckCircle2, PackageX, Pencil, Undo2 } from "lucide-react";

import { UI_LABELS } from "@/constants";
import { BackToOrderButton } from "@/components/backoffice/BackToOrder";
import { ActionTrigger } from "@/components/shared/ObjectActions";
import { SplitActions } from "@/components/shared/SplitActions";

import { DeliveryNoteAction, useCanDownloadDeliveryNote } from "./DeliveryNoteAction";
import {
  FailureReasonCorrectionAction,
  useCanCorrectFailureReason,
} from "./FailureReasonCorrectionAction";
import { ShipmentCancelAction, useCanCancelShipment } from "./ShipmentCancelAction";

import type { ReactNode } from "react";
import type { DeliveryOutcome } from "@/constants";
import type { Shipment } from "@/features/shipping/types";

const L = UI_LABELS.shipping.shipment;
const OUTCOME_ICON = {
  DELIVERED: CheckCircle2,
  DELIVERY_FAILED: PackageX,
  RETURNED: Undo2,
} as const;

/** "Về đơn …" là nút phụ (viền), không tranh nút chính với việc của lô. */
const SECONDARY =
  "border-border-default bg-bg-surface text-ink-primary hover:bg-bg-muted hover:text-ink-primary h-(--action-h) rounded-(--action-radius) px-(--action-px)";

/**
 * Thao tác ở đầu trang chi tiết lô giao (backoffice-erp-ui mục 24): MỘT nút chính + "▾" mở các việc còn lại, "Về đơn …" là
 * nút phụ cạnh đó. Thứ tự: ghi nhận kết quả → sửa kết quả / lý do → tải PDF biên bản → huỷ lô (chữ đỏ, cuối). Việc đầu
 * tiên có mặt là nút chính. Mỗi việc tự giữ hộp thoại của nó. Quyền và trạng thái do các hàm gate quyết định (UI-only —
 * Backend phải re-check).
 */
export function ShipmentActions({
  data,
  outcomes,
  canCorrect,
  onOutcome,
  onCorrect,
}: {
  data: Shipment;
  /** Kết quả ghi nhận được (`allowedOutcomes`). */
  outcomes: readonly DeliveryOutcome[];
  /** Sửa tay kết quả giao được (`canCorrectOutcome`). */
  canCorrect: boolean;
  onOutcome: (outcome: DeliveryOutcome) => void;
  onCorrect: () => void;
}) {
  const { shipment } = data;
  const canDownload = useCanDownloadDeliveryNote(shipment);
  const canFixReason = useCanCorrectFailureReason(shipment);
  const canCancel = useCanCancelShipment(shipment);
  // Menu đóng ngay khi bấm "Tải PDF" nên câu lỗi hiện ở đây, dưới hàng nút
  const [noteError, setNoteError] = useState<string | null>(null);

  const items: { key: string; node: ReactNode }[] = [
    ...outcomes.map((value) => ({
      key: value,
      node: (
        <ActionTrigger
          icon={OUTCOME_ICON[value]}
          label={L.outcomeAction[value]}
          onClick={() => onOutcome(value)}
        />
      ),
    })),
    ...(canCorrect
      ? [
          {
            key: "correct",
            node: <ActionTrigger icon={Pencil} label={L.correction.action} onClick={onCorrect} />,
          },
        ]
      : []),
    ...(canFixReason
      ? [{ key: "reason", node: <FailureReasonCorrectionAction shipment={shipment} /> }]
      : []),
    ...(canDownload
      ? [
          {
            key: "note",
            node: <DeliveryNoteAction shipment={shipment} onError={setNoteError} />,
          },
          {
            key: "note-download",
            node: <DeliveryNoteAction shipment={shipment} onError={setNoteError} mode="download" />,
          },
        ]
      : []),
    ...(canCancel ? [{ key: "cancel", node: <ShipmentCancelAction data={data} /> }] : []),
  ];
  const [primary, ...rest] = items;

  return (
    <>
      <div className="flex flex-wrap items-center gap-2 lg:justify-end">
        <BackToOrderButton
          orderId={shipment.orderId}
          orderNumber={shipment.orderNumber}
          className={SECONDARY}
        />
        {primary && (
          <SplitActions primary={primary.node} menuLabel={L.moreActions} hasMenu={rest.length > 0}>
            {rest.map((item) => (
              <Fragment key={item.key}>{item.node}</Fragment>
            ))}
          </SplitActions>
        )}
      </div>
      {noteError && (
        <p role="alert" className="text-danger text-[0.8125rem]">
          {noteError}
        </p>
      )}
    </>
  );
}
