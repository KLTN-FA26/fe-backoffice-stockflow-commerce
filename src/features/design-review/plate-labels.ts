/**
 * Plate choice at approval (BE `PlateSets.Choice`, `PlateOptions`, KE-HOACH 3.11.3-3.11.4): the kinds, the reasons a
 * kind is not offered, and the Vietnamese words. Kept in this feature so the branch builds alone; the quote round's
 * `constants/labels-quote-costing.ts` uses the same words ("khuôn", "bộ khuôn", "Làm khuôn mới", plate set statuses) and
 * the two can be unified once both are merged.
 */

/** BE `PlateSets.Choice`. */
export const DESIGN_PLATE_CHOICES = ["NEW", "REUSE_PARENT", "PARTIAL", "PER_RUN"] as const;
export type DesignPlateChoiceKind = (typeof DESIGN_PLATE_CHOICES)[number];

/** Kinds that make plates and therefore carry a cost (BE `PlateSet.requireCost`: whole dong above 0). */
export const DESIGN_PLATE_COSTED: readonly DesignPlateChoiceKind[] = ["NEW", "PARTIAL", "PER_RUN"];

/** `PlateChoiceRequest.plateCount` (`@Positive @Max(14)`), read for PARTIAL only. */
export const DESIGN_PLATE_PARTIAL_MAX = 14;

/**
 * Reasons that only say the kind does not apply to this design (method or no parent): the kind is hidden, not shown
 * disabled. The other reasons are about the parent's set and are shown next to the disabled kind.
 */
export const DESIGN_PLATE_HIDDEN_REASONS: readonly string[] = [
  "PER_RUN_METHOD",
  "KEPT_METHOD",
  "NOT_A_REVISION",
];

export const DESIGN_PLATE_CHOICE_LABELS = {
  NEW: "Làm khuôn mới",
  REUSE_PARENT: "Dùng lại khuôn cũ",
  PARTIAL: "Làm một phần",
  PER_RUN: "Khuôn mỗi lần in",
} as const satisfies Record<DesignPlateChoiceKind, string>;

/** BE `PlateOptions.refused` reason codes (and `NOT_OFFERED` from `DesignReviewService.requirePlateChoice`). */
export const DESIGN_PLATE_REFUSAL_LABELS: Readonly<Record<string, string>> = {
  PER_RUN_METHOD: "Cách in làm khuôn mỗi lần",
  KEPT_METHOD: "Cách in giữ khuôn",
  NOT_A_REVISION: "Không phải bản sửa",
  PARENT_HAS_NO_SET: "Mã cũ chưa có khuôn",
  PARENT_SET_PER_RUN: "Khuôn cũ làm mỗi lần in",
  PARENT_SET_RETIRED: "Khuôn cũ ngừng dùng",
  PARENT_SET_BASE_RETIRED: "Khuôn gốc ngừng dùng",
  PARENT_SET_EXPIRED: "Khuôn cũ hết hạn lưu",
  PARENT_SET_NOT_MADE: "Khuôn cũ chưa làm",
  NOT_OFFERED: "Không được chọn",
};

/** BE `PlateSetStatus` (same words as the quote round's `PLATE_SET_STATUS_LABELS`). */
export const DESIGN_PLATE_SET_STATUS_LABELS: Readonly<Record<string, string>> = {
  NOT_MADE: "Chưa làm",
  IN_USE: "Đang dùng",
  RETIRED: "Ngừng dùng",
};

export const DESIGN_PLATE_LABELS = {
  title: "Khuôn",
  cost: "Giá khuôn",
  partialCount: "Số khuôn làm lại",
  partialCountHint: "Trống = tất cả",
  loading: "Đang tải lựa chọn khuôn…",
  loadFailed: "Không tải được lựa chọn khuôn.",
  retry: "Thử lại",
  required: "Chọn khuôn",
  costRequired: "Nhập giá khuôn",
  costPositive: "Giá khuôn phải lớn hơn 0",
  partialRange: `Từ 1 đến ${DESIGN_PLATE_PARTIAL_MAX} khuôn`,
  parent: (sku: string) => `Mã cũ ${sku}`,
  expired: "Hết hạn lưu",
  parentNoSet: "chưa có khuôn",
  // Errors (BE answers these in English: the screen says them in Vietnamese).
  errorRequired: "Chọn khuôn cho thiết kế trước khi duyệt.",
  errorNotAllowed: "Lựa chọn khuôn này không còn dùng được — chọn lại.",
  errorNotAllowedReason: (reason: string) =>
    `Lựa chọn khuôn này không còn dùng được (${reason}) — chọn lại.`,
  errorInvalid:
    "Thông tin khuôn không hợp lệ: giá khuôn là số đồng lớn hơn 0, số khuôn làm lại không quá số khuôn của thiết kế.",
} as const;
