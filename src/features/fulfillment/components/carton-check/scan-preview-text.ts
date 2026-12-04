import { UI_LABELS } from "@/constants";

import type { ScanPreview } from "@/features/fulfillment/carton-check-types";

const T = UI_LABELS.cartonCheck.tryScan;

export interface ScanPreviewLine {
  /** Xanh khi mã đúng, đang dùng (mới nhất, thuộc phiên này, thùng chưa loại); còn lại đỏ. */
  tone: "positive" | "danger";
  message: string;
}

const REMOVED = "REMOVED";

/**
 * MỘT dòng kết quả "Thử quét" (SPEC 04/12 §6.1): `LPN · thùng C3 · đơn SO-… · phiên này` · `Nhãn C3-V2 · … · mới nhất` ·
 * `Nhãn cũ v1 · … · mới nhất v2` · `Thùng đã loại` · `Không thuộc phiên này` · `Không nhận ra mã`. Chỉ nói những gì BE
 * trả (không bịa): thiếu field thì bỏ đoạn đó.
 */
export function scanPreviewLine(preview: ScanPreview): ScanPreviewLine {
  if (preview.kind === "UNKNOWN") return { tone: "danger", message: T.unknown };
  const removed = preview.cartonStatus === REMOVED;
  const carton = preview.packageNo == null ? null : T.carton(preview.packageNo);
  const order = preview.orderNumber ? T.order(preview.orderNumber) : null;
  const inSession = preview.inThisContext;
  const context = inSession ? null : T.notInSession;
  let parts: (string | null)[];
  let current = true;

  if (preview.kind === "LPN") {
    parts = [T.lpn, carton, order, inSession ? T.inSession : context];
  } else {
    const latest = preview.currentVersion ?? preview.scannedVersion;
    // Nhãn cũ chỉ khi BE nói không phải mới nhất VÀ mã mang số phiên bản; còn lại là bản mới nhất
    current = preview.current !== false || preview.scannedVersion == null;
    if (current) {
      const version = preview.scannedVersion ?? preview.currentVersion;
      parts = [
        preview.packageNo != null && version != null
          ? T.labelCode(preview.packageNo, version)
          : T.labelPlain,
        order,
        T.labelLatest,
        context,
      ];
    } else {
      parts = [
        T.labelOld(preview.scannedVersion ?? 0),
        carton,
        order,
        latest != null ? T.labelOldLatest(latest) : null,
        context,
      ];
    }
  }
  if (removed) parts.push(T.removed);
  return {
    tone: inSession && current && !removed ? "positive" : "danger",
    message: parts.filter((part): part is string => !!part).join(" · "),
  };
}
