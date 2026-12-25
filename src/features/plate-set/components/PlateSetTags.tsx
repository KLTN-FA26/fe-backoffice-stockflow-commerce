import {
  PLATE_SET_DISPLAY_STATUS_LABELS,
  PLATE_SET_DISPLAY_STATUS_TONES,
} from "@/constants/plate-set";

import { ToneDot } from "@/components/shared/column-helpers";

import type { PlateSetDisplayStatus } from "@/constants/plate-set";

/** Trạng thái bộ khuôn (Hết hạn = đang dùng đã quá ngày giữ). */
export function PlateSetStatusTag({ status }: { status: PlateSetDisplayStatus }) {
  return (
    <ToneDot
      tone={PLATE_SET_DISPLAY_STATUS_TONES[status]}
      label={PLATE_SET_DISPLAY_STATUS_LABELS[status]}
    />
  );
}
