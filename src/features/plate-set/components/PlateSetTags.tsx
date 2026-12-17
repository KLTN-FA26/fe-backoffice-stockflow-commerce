import { StatusTag } from "@/components/shared/StatusTag";

import {
  PLATE_FEE_STATE_LABELS,
  PLATE_FEE_STATE_TONES,
  PLATE_SET_STATUS_LABELS,
  PLATE_SET_STATUS_TONES,
} from "../pending-shared";

import type { PlateFeeState, PlateSetDisplayStatus } from "../pending-shared";

/** Trạng thái bộ khuôn (Hết hạn = đang dùng đã quá ngày giữ). */
export function PlateSetStatusTag({ status }: { status: PlateSetDisplayStatus }) {
  return (
    <StatusTag tone={PLATE_SET_STATUS_TONES[status]}>{PLATE_SET_STATUS_LABELS[status]}</StatusTag>
  );
}

/** Tiền khuôn: không thu / chưa thu / đã tính vào đơn / công ty chịu. */
export function PlateFeeTag({ state }: { state: PlateFeeState }) {
  return <StatusTag tone={PLATE_FEE_STATE_TONES[state]}>{PLATE_FEE_STATE_LABELS[state]}</StatusTag>;
}
