"use client";

import { ScanLine } from "lucide-react";

import { UI_LABELS } from "@/constants";
import { Button } from "@/components/ui/button";

const S = UI_LABELS.cartonCheck.tryScan;

/**
 * Nút mở / thu ô "Thử quét" của phiên đã kiểm xong: lúc đó hiếm khi cần thử mã nữa, nên bảng thùng rộng hết trang và ô
 * thử quét chỉ hiện khi bấm.
 */
export function TryScanToggle({ open, onToggle }: { open: boolean; onToggle: () => void }) {
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      aria-expanded={open}
      onClick={onToggle}
      className="h-(--action-h) rounded-(--action-radius) px-(--action-px)"
    >
      {!open && <ScanLine className="size-3.5" aria-hidden />}
      {open ? S.fold : S.title}
    </Button>
  );
}
