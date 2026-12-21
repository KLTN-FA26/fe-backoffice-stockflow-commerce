/**
 * Lịch sử quy tắc in — "cấu hình in" là model 3D của quy cách, trang này là các thay đổi của cách in, ma trận, loại
 * sản phẩm in và ngoại lệ quy cách (FE-02 §B4, BE `GET /print-methods/changes`, `PrintRuleChangeResponse`). `before` / `after` là cột
 * của dòng theo tên trường API (BE `PrintRuleRows`) — bảng dưới đổi tên trường và giá trị mã sang chữ người đọc được.
 */

import { OVER_LIMIT_POLICY_LABELS, PRINT_LAYOUT_LABELS } from "./labels-design-sales";
import {
  INK_MODE_LABELS,
  PRINT_MATERIAL_TONE_LABELS,
  PRINT_MATRIX_LABELS as M,
  PRINT_METHOD_LABELS as P,
  PRINT_METHOD_STATUS_LABELS,
  PRINT_SHAPE_LABELS,
  SEAM_MODE_LABELS,
  TAPERED_CUP_ARTWORK_LABELS,
  TONE_MODE_LABELS,
} from "./labels-print-method";

/** Các cấp của quy tắc in (BE `PrintRuleTier`); chất liệu in thêm 2026-12-20. */
export const PRINT_RULE_TIERS = [
  "METHOD",
  "PRODUCT_TYPE",
  "MATRIX_CELL",
  "VARIANT_RULE",
  "VARIANT_TYPE",
  "MATERIAL",
] as const;
export const PRINT_RULE_TIER_LABELS: Readonly<Record<string, string>> = {
  METHOD: "Cách in",
  PRODUCT_TYPE: "Loại sản phẩm in",
  MATRIX_CELL: "Ô ma trận",
  VARIANT_RULE: "Ngoại lệ quy cách",
  VARIANT_TYPE: "Gán loại cho quy cách",
  MATERIAL: "Chất liệu in",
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
  tone: "Nền",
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
  tone: PRINT_MATERIAL_TONE_LABELS,
};

/** Trường id — đã hiện ở cột "Áp cho" bằng mã / SKU, không lặp trong cột thay đổi. */
export const PRINT_HISTORY_ID_FIELDS = [
  "printMethodId",
  "printProductTypeId",
  "variantId",
] as const;

export const PRINT_HISTORY_LABELS = {
  navLabel: "Lịch sử quy tắc in",
  listTitle: "Lịch sử quy tắc in",
  noun: "thay đổi",
  emptyTitle: "Chưa có thay đổi",
  emptyDescription:
    "Mỗi lần lưu cách in, ma trận, loại sản phẩm in hay ngoại lệ quy cách sẽ ghi vào đây.",
  colWhen: "Thời điểm",
  colBy: "Người sửa",
  colTier: "Cấp",
  filterMethod: "Cách in",
  filterType: "Loại sản phẩm in",
  filterLayout: "Kiểu in",
  filterVariant: "Quy cách",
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
  filterMaterial: "Chất liệu in",
  filterSearch: "Tìm…",
  filterEmpty: "Không có lựa chọn",
  pageScope: "Các dòng của một lần lưu có thể nằm ở hai trang liền nhau.",
  historyLink: "Lịch sử thay đổi",
  /** Link từ Tra quy cách: BE lọc đúng id quy cách → chỉ ngoại lệ + gán loại của quy cách đó. */
  variantHistoryLink: "Lịch sử ngoại lệ & gán loại",
  variantHistoryHint:
    "Chỉ gồm thay đổi riêng của quy cách này: ngoại lệ in và loại sản phẩm in gán tay. Thay đổi của cách in, loại hay ma trận cũng áp lên quy cách nhưng xem bằng lọc Cách in / Loại trong Lịch sử quy tắc in.",
  errorCopy: {
    pageTitle: "Lịch sử quy tắc in",
    notFoundTitle: "Không tìm thấy",
    notFoundDescription: "Không đọc được lịch sử quy tắc in.",
    forbiddenDescription: "Bạn không có quyền xem lịch sử quy tắc in.",
    noReadDescription: "Bạn không có quyền xem lịch sử quy tắc in.",
  },
} as const;
