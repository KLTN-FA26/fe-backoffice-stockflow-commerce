"use client";

import { useOutcomeEvidence } from "@/features/shipping/useOutcomeEvidence";

import { OutcomeEvidenceField } from "../shipment/OutcomeEvidenceField";

import type { DeliveryUploadKind } from "@/constants";

/**
 * Ô file của nhập thay kết quả giao (hợp đồng P5): mỗi file tải lên kho ngay khi chọn với `kind` (POD / ảnh giao thất bại /
 * ảnh thùng / ảnh sự cố), báo các `uploadId` đã xong cho form. Bỏ ô (đổi kết quả, bỏ thùng / sự cố) thì huỷ lượt tải dở.
 */
export function UploadIdsField({
  shipmentId,
  kind,
  label,
  hint,
  required,
  error,
  onChange,
}: {
  shipmentId: string;
  kind: DeliveryUploadKind;
  label: string;
  hint?: string;
  required?: boolean;
  error?: string;
  onChange: (uploadIds: string[], busy: boolean, unmounting?: boolean) => void;
}) {
  const evidence = useOutcomeEvidence(shipmentId, "outcome", { kind, onChange });
  return (
    <OutcomeEvidenceField
      evidence={evidence}
      label={label}
      hint={hint}
      required={required}
      error={error}
    />
  );
}
