"use client";

import { PICK_LINE_LABELS, PICK_LINE_LIMITS } from "@/constants";
import { ScanInput } from "@/components/backoffice/ScanInput";

import type { PickLpnScan } from "./usePickLpnScan";

const L = PICK_LINE_LABELS.walkScan;

/**
 * Ô quét LPN của cả nhiệm vụ trên màn đi lượt (PICK-LPN-0303): máy quét gõ mã + Enter → xác nhận thùng đó ngay (thứ
 * tự nào cũng được, không chọn dòng, không quét vị trí); ô tự xoá và giữ focus sau mỗi lần quét (`ScanInput`). Khoá khi
 * hộp quét của một bin đang mở — hộp có ô LPN riêng, cùng cách xử lý — để không giành phím của hộp.
 */
export function WalkLpnScan({ scan, disabled }: { scan: PickLpnScan; disabled: boolean }) {
  return (
    <ScanInput
      id="pick-walk-lpn"
      label={L.label}
      placeholder={L.placeholder}
      hint={L.hint}
      maxLength={PICK_LINE_LIMITS.lpnMax}
      disabled={disabled}
      pending={scan.pending}
      feedback={scan.feedback}
      submitLabel={L.submit}
      compact
      onScan={scan.onScan}
    />
  );
}
