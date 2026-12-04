/**
 * Shipping — kết quả "Thử quét" trên chuyến (BE `LoadScanPreviewResponse`, `GET loads/{id}/scan-preview?code=`, SPEC 04/12/2026
 * §4.1): mã là LPN hay nhãn, của thùng / đơn / phiên bản nào, mới nhất hay nhãn cũ, thuộc xe này hay xe khác — KHÔNG ghi gì.
 * Trường vắng khi không áp dụng (BE bỏ null); `kind` lạ → UNKNOWN.
 */

import { z } from "zod";

import { tolerantEnum } from "./schemas";

export const SCAN_PREVIEW_KINDS = ["LPN", "LABEL"] as const;

export const scanPreviewSchema = z.object({
  kind: tolerantEnum(SCAN_PREVIEW_KINDS),
  code: z.string().nullish(),
  lpn: z.string().nullish(),
  labelCode: z.string().nullish(),
  /** Phiên bản in trên nhãn (`-V<n>`); vắng với mã không có phiên bản và với LPN. */
  scannedVersion: z.number().int().nullish(),
  currentVersion: z.number().int().nullish(),
  /** Nhãn: là bản mới nhất. */
  current: z.boolean().nullish(),
  orderNumber: z.string().nullish(),
  packageNo: z.number().int().nullish(),
  sku: z.string().nullish(),
  quantity: z.number().int().nullish(),
  cartonStatus: z.string().nullish(),
  shipmentCode: z.string().nullish(),
  /** Chuyến đang sống mà kế hoạch xếp thùng lên xe của nó. */
  loadCode: z.string().nullish(),
  /** Thùng nằm trên xe của CHÍNH chuyến này. */
  inThisContext: z.boolean().nullish(),
});
