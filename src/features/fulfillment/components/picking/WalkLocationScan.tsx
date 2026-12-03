"use client";

import { useState } from "react";

import { PICK_LINE_LABELS, PICK_LINE_LIMITS } from "@/constants";
import { ScanInput } from "@/components/backoffice/ScanInput";

import type { ScanFeedback } from "@/components/backoffice/ScanInput";

const L = PICK_LINE_LABELS.walkScan;

/**
 * Ô quét vị trí luôn sẵn trên màn đi lượt: đứng ở bin nào thì quét tem bin đó → mở hộp lấy thùng ở bin đó (vị trí đã
 * nhận, chỉ còn quét LPN). Không theo thứ tự lộ trình — BE chỉ gợi ý (BR-03.3). `onScan` trả false khi bin không có
 * thùng chờ lấy trong lượt → báo ngay tại ô. Khoá khi hộp quét đang mở để không giành phím của hộp.
 */
export function WalkLocationScan({
  onScan,
  disabled,
}: {
  onScan: (code: string) => boolean;
  disabled: boolean;
}) {
  const [feedback, setFeedback] = useState<ScanFeedback | null>(null);
  return (
    <ScanInput
      id="pick-walk-location"
      label={L.label}
      placeholder={L.placeholder}
      hint={L.hint}
      maxLength={PICK_LINE_LIMITS.codeMax}
      disabled={disabled}
      feedback={feedback}
      submitLabel={L.submit}
      onScan={(code) => {
        const opened = onScan(code);
        setFeedback((prev) =>
          opened ? null : { tone: "danger", message: L.notInWalk(code), seq: (prev?.seq ?? 0) + 1 },
        );
      }}
    />
  );
}
