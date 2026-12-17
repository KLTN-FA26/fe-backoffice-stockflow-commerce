import { PLATE_FEE_STATE_LABELS } from "@/constants/labels-quote-costing";
import {
  PLATE_SET_DISPLAY_STATUS_LABELS,
  PLATE_SET_DISPLAY_STATUS_TONES,
} from "@/constants/plate-set";
import { PLATE_FEE_STATE_TONES } from "@/constants/quote-costing";

import { StatusTag } from "@/components/shared/StatusTag";

import type { PlateSetDisplayStatus } from "@/constants/plate-set";
import type { PlateFeeState } from "@/constants/quote-costing";

/** Trạng thái bộ khuôn (Hết hạn = đang dùng đã quá ngày giữ). */
export function PlateSetStatusTag({ status }: { status: PlateSetDisplayStatus }) {
  return (
    <StatusTag tone={PLATE_SET_DISPLAY_STATUS_TONES[status]}>
      {PLATE_SET_DISPLAY_STATUS_LABELS[status]}
    </StatusTag>
  );
}

/** Tiền khuôn: không thu / chưa thu / đã tính vào đơn / công ty chịu. */
export function PlateFeeTag({ state }: { state: PlateFeeState }) {
  return <StatusTag tone={PLATE_FEE_STATE_TONES[state]}>{PLATE_FEE_STATE_LABELS[state]}</StatusTag>;
}
