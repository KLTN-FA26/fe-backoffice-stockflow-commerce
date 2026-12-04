"use client";

import { useState } from "react";
import { PencilLine } from "lucide-react";

import { SHIPMENT_FAILURE_REASON_PERMISSIONS, UI_LABELS } from "@/constants";
import { useCan } from "@/lib/auth";
import { hasFailureReason } from "@/features/shipping/failure-reason-schemas";
import { ActionTrigger } from "@/components/shared/ObjectActions";

import { FailureReasonCorrectionDialog } from "./FailureReasonCorrectionDialog";

import type { ShipmentRow } from "@/features/shipping/types";

const C = UI_LABELS.shipping.afterHandover.reasonCorrection;

/** Có mục "Sửa lý do thất bại" cho lô này không (quyền + lô có lý do thất bại). */
export function useCanCorrectFailureReason(shipment: ShipmentRow): boolean {
  return useCan(SHIPMENT_FAILURE_REASON_PERMISSIONS.correct) && hasFailureReason(shipment);
}

/**
 * Mục "Sửa lý do thất bại" của lô đã giao thất bại / đã hoàn (docs 09 edge "hoàn hàng khi còn Handed Over"), chỉ khi có
 * quyền sửa tay kết quả giao. UI-only — Backend phải re-check quyền và trạng thái (409 SHIPMENT_FAILURE_REASON_LOCKED).
 */
export function FailureReasonCorrectionAction({ shipment }: { shipment: ShipmentRow }) {
  const canCorrect = useCanCorrectFailureReason(shipment);
  const [open, setOpen] = useState(false);
  if (!canCorrect) return null;
  return (
    <>
      <ActionTrigger icon={PencilLine} label={C.button} onClick={() => setOpen(true)} />
      {open && <FailureReasonCorrectionDialog shipment={shipment} onClose={() => setOpen(false)} />}
    </>
  );
}
