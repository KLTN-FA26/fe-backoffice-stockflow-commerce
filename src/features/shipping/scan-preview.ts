/**
 * Shipping — một dòng kết quả "Thử quét" trên chuyến (SPEC 04/12/2026 §6.2): `Nhãn C3-V2 · đơn ${order} · xe này` ·
 * `Nhãn cũ v1 · mới nhất v2` · `Kiện xe khác (${loadCode})` · `Đây là LPN` · `Không nhận ra mã`. Hàm thuần, KHÔNG web-only
 * (mobile chép nguyên). Không ghi gì — chỉ diễn giải câu trả lời của BE.
 */

import { UI_LABELS } from "@/constants";

import type { ScanPreview } from "./types";

const S = UI_LABELS.shipping.pack.scanPreview;

export type ScanPreviewTone = "ok" | "warn" | "neutral";

export interface ScanPreviewLine {
  text: string;
  tone: ScanPreviewTone;
}

export function scanPreviewLine(preview: ScanPreview): ScanPreviewLine {
  if (preview.kind === "UNKNOWN") return { text: S.unknown, tone: "warn" };
  if (preview.kind === "LPN") return { text: S.lpn, tone: "neutral" };
  // Nhãn cũ: nói trước, dù thùng thuộc xe nào
  if (preview.current === false)
    return {
      text: S.oldLabel(preview.scannedVersion ?? null, preview.currentVersion ?? null),
      tone: "warn",
    };
  // Thùng nằm trên xe khác của kế hoạch
  if (preview.inThisContext === false && preview.loadCode)
    return { text: S.otherVehicle(preview.loadCode), tone: "warn" };
  if (preview.inThisContext === false) return { text: S.otherVehicle(null), tone: "warn" };
  const version = preview.scannedVersion ?? preview.currentVersion;
  const base = preview.labelCode ?? preview.code ?? "";
  const name =
    preview.packageNo != null && version != null ? `C${preview.packageNo}-V${version}` : base;
  return { text: S.label(name, preview.orderNumber ?? null), tone: "ok" };
}
