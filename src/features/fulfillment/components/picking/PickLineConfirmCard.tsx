"use client";

import { PICK_LINE_LABELS, PICK_LINE_LIMITS } from "@/constants";
import { ScanInput } from "@/components/backoffice/ScanInput";
import { Alert } from "@/components/shared/Alert";

import { PickLineTarget } from "./PickLineTarget";

import type { PickLine } from "@/features/fulfillment/types";
import type { ReactNode } from "react";
import type { PickLpnScan } from "./usePickLpnScan";

const L = PICK_LINE_LABELS;

/**
 * Hộp xem một bin khi đi lượt (PICK-LPN-0303): đầu thẻ nói rõ vị trí và các thùng ở bin (thùng đã lấy có dấu tích) làm
 * hướng dẫn, và MỘT ô quét LPN lớn (`ScanInput`, 48px) — quét LPN thùng nào của nhiệm vụ cũng xác nhận thùng đó ngay,
 * không quét vị trí, không phải chọn dòng trước. Máy quét gửi Enter sau mã; gõ tay thì Enter hoặc nút "Xác nhận thùng".
 * Không có số lượng vì mỗi dòng là một thùng (BR-04). Thao tác phụ (báo thiếu theo dòng, kèm vị trí) nằm ở `extraActions`.
 */
export function PickLineConfirmCard({
  line,
  binLines,
  scan,
  bare = false,
  extraActions,
}: {
  /** Thùng gợi ý của bin (chờ lấy đầu tiên). */
  line: PickLine;
  /** Các thùng của lượt ở cùng bin (mọi trạng thái) — đầu thẻ liệt kê đủ. */
  binLines?: readonly PickLine[];
  scan: PickLpnScan;
  /** Không khung thẻ — đặt trong dialog đã có khung. */
  bare?: boolean;
  /** Thao tác phụ dưới ô quét (vd báo thiếu thùng). */
  extraActions?: ReactNode;
}) {
  return (
    <section
      className={
        bare
          ? "space-y-4 p-5"
          : "border-border-default bg-bg-surface space-y-4 rounded-[var(--card-radius)] border p-[var(--card-pad)] shadow-(--card-shadow)"
      }
    >
      <PickLineTarget line={line} binLines={binLines} />
      {!line.lpn && (
        <Alert tone="warning" title={L.noLpn}>
          {null}
        </Alert>
      )}
      <ScanInput
        id="pick-lpn"
        label={L.scanLpn}
        placeholder={L.scanLpnPlaceholder}
        hint={L.lpnHint}
        maxLength={PICK_LINE_LIMITS.lpnMax}
        pending={scan.pending}
        feedback={scan.feedback}
        submitLabel={L.scanLpnConfirm}
        onScan={scan.onScan}
      />
      {extraActions}
    </section>
  );
}
