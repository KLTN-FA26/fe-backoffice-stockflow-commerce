/**
 * Lịch sử cấu hình in (FE-02 §B4, BE `GET /print-methods/changes`, `PrintRuleChangeResponse`). `before` / `after` là cột
 * của dòng theo tên trường API (BE `PrintRuleRows`) — bảng dưới đổi tên trường và giá trị mã sang chữ người đọc được.
 */

import { OVER_LIMIT_POLICY_LABELS, PRINT_LAYOUT_LABELS } from "./labels-design-sales";
import {
  INK_MODE_LABELS,
  PRINT_MATERIAL_LABELS,
  PRINT_MATRIX_LABELS as M,
  PRINT_METHOD_LABELS as P,
  PRINT_METHOD_STATUS_LABELS,
  PRINT_SHAPE_LABELS,
  SEAM_MODE_LABELS,
  TAPERED_CUP_ARTWORK_LABELS,
  TONE_MODE_LABELS,
} from "./labels-print-method";

/** Năm cấp của cấu hình in (BE `PrintRuleTier`). */
export const PRINT_RULE_TIERS = [
  "METHOD",
  "PRODUCT_TYPE",
  "MATRIX_CELL",
  "VARIANT_RULE",
  "VARIANT_TYPE",
] as const;
export const PRINT_RULE_TIER_LABELS: Readonly<Record<string, string>> = {
  METHOD: "Cách in",
  PRODUCT_TYPE: "Loại sản phẩm in",
  MATRIX_CELL: "Ô ma trận",
  VARIANT_RULE: "Ngoại lệ quy cách",
  VARIANT_TYPE: "Gán loại cho quy cách",
};

/** BE `PrintRuleChangeAction` — bật / tắt là `UPDATE` của trạng thái. */
export const PRINT_RULE_CHANGE_ACTION_LABELS: Readonly<Record<string, string>> = {
  CREATE: "Thêm",
  UPDATE: "Sửa",
  DELETE: "Xoá",
};

/** Tên trường của `before` / `after`; trường lạ hiện nguyên tên. */
export const PRINT_HISTORY_FIELD_LABELS: Readonly<Record<string, string>> = {
  code: "Mã",
  name: "Tên",
  inkMode: P.inkMode,
  maxColours: P.maxColours,
  whiteInk: P.whiteInk,
  whiteCounts: P.whiteCounts,
  whiteUnderbase: P.whiteUnderbase,
  toneMode: P.toneMode,
  minLineMm: P.minLineMm,
  minTextPt: P.minTextPt,
  minReverseLineMm: P.minReverseLineMm,
  minReverseTextPt: P.minReverseTextPt,
  specialInks: P.specialInks,
  overLimitPolicy: P.overLimitPolicy,
  taperedCupArtwork: P.taperedCupArtwork,
  customerNote: P.customerNote,
  sortOrder: P.sortOrder,
  minOrderQuantity: P.minOrderQuantity,
  leadTimeDays: P.leadTimeDays,
  status: "Trạng thái",
  shape: "Hình dạng",
  printLayout: "Kiểu vùng in",
  materials: "Chất liệu",
  allowed: "Cho in",
  reason: "Lý do ngoại lệ",
  frameWidthMm: M.frameWidthMm,
  frameHeightMm: M.frameHeightMm,
  seamMode: M.seamMode,
  seamGapMm: M.seamGapMm,
  safeTopMm: M.safeTopMm,
  safeBottomMm: M.safeBottomMm,
  safeSideMm: M.safeSideMm,
  bleedMm: M.bleedMm,
};

/** Trường mang mã (enum) → bảng nhãn của nó. */
export const PRINT_HISTORY_VALUE_LABELS: Readonly<
  Record<string, Readonly<Record<string, string>>>
> = {
  inkMode: INK_MODE_LABELS,
  toneMode: TONE_MODE_LABELS,
  overLimitPolicy: OVER_LIMIT_POLICY_LABELS,
  taperedCupArtwork: TAPERED_CUP_ARTWORK_LABELS,
  status: PRINT_METHOD_STATUS_LABELS,
  shape: PRINT_SHAPE_LABELS,
  printLayout: PRINT_LAYOUT_LABELS,
  seamMode: SEAM_MODE_LABELS,
  materials: PRINT_MATERIAL_LABELS,
};

/** Trường id — đã hiện ở cột "Áp cho" bằng mã / SKU, không lặp trong cột thay đổi. */
export const PRINT_HISTORY_ID_FIELDS = [
  "printMethodId",
  "printProductTypeId",
  "variantId",
] as const;

export const PRINT_HISTORY_LABELS = {
  navLabel: "Lịch sử cấu hình in",
  listTitle: "Lịch sử cấu hình in",
  noun: "thay đổi",
  emptyTitle: "Chưa có thay đổi",
  emptyDescription:
    "Mỗi lần lưu cách in, ma trận, loại sản phẩm in hay ngoại lệ quy cách sẽ ghi vào đây.",
  colWhen: "Thời điểm",
  colBy: "Người sửa",
  colTier: "Cấp",
  colTarget: "Áp cho",
  colAction: "Việc",
  colChanges: "Thay đổi",
  colReason: "Lý do",
  sameSave: "cùng lần lưu",
  yes: "Có",
  no: "Không",
  none: "—",
  unknownUser: "Không rõ",
  noFieldChange: "Không đổi trường nào",
  variantFilter: (sku: string) => `Quy cách ${sku}`,
  variantFilterUnknown: "Một quy cách",
  filterSearch: "Tìm…",
  filterEmpty: "Không có lựa chọn",
  pageScope: "Các dòng của một lần lưu có thể nằm ở hai trang liền nhau.",
  historyLink: "Lịch sử thay đổi",
  errorCopy: {
    pageTitle: "Lịch sử cấu hình in",
    notFoundTitle: "Không tìm thấy",
    notFoundDescription: "Không đọc được lịch sử cấu hình in.",
    forbiddenDescription: "Bạn không có quyền xem cấu hình in.",
    noReadDescription: "Bạn không có quyền xem cấu hình in.",
  },
} as const;
