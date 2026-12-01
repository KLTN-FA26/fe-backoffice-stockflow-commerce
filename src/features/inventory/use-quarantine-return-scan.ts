"use client";

import { useState } from "react";

import { QUARANTINE_RETURN_LABELS } from "@/constants/labels-quarantine-returns";

import { matchScannedLpn } from "./quarantine-return-selectors";

import type { ScanFeedback } from "@/components/backoffice/ScanInput";
import type { QuarantinedReturn } from "./quarantine-return-schemas";

const L = QUARANTINE_RETURN_LABELS;

/**
 * Ô quét của màn Cách ly. Đang xử lý một phiếu hoàn (WF-05, docs 20 §4.4 bước 3): LPN quét được đối chiếu với LPN dự
 * kiến của phiếu — đúng phiếu và còn chờ quyết thì mở thùng; không thuộc phiếu hoặc không còn quyết được thì từ chối, báo
 * rõ lý do, không mở. Không chọn phiếu: quét tay như trước (mọi thùng trong phạm vi kho). BE vẫn tự kiểm khi gỡ cách ly.
 */
export function useQuarantineReturnScan(
  entry: QuarantinedReturn | null,
  openCarton: (lpn: string) => void,
) {
  const [feedback, setFeedback] = useState<ScanFeedback | null>(null);
  const say = (tone: ScanFeedback["tone"], message: string) =>
    setFeedback((previous) => ({ tone, message, seq: (previous?.seq ?? 0) + 1 }));
  const onScan = (code: string) => {
    const lpn = code.trim().toUpperCase();
    if (!lpn) return;
    if (!entry) {
      setFeedback(null);
      openCarton(lpn);
      return;
    }
    const match = matchScannedLpn(entry, lpn);
    const receipt = entry.origin.returnReceiptNumber ?? entry.origin.returnReceiptId;
    if (match.kind === "notInReturn") {
      say("danger", L.scan.notInReturn(match.lpn, receipt));
      return;
    }
    if (match.kind === "notActionable") {
      say("danger", L.scan.notActionable(match.carton.lpn, L.stateLabels[match.carton.state]));
      return;
    }
    say("positive", L.scan.matched(match.carton.lpn));
    openCarton(match.carton.lpn);
  };
  return { feedback, onScan, clear: () => setFeedback(null) };
}
