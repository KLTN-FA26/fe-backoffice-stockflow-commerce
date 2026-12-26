/** Chữ của màn "Thuế suất GTGT" — nhãn ngắn, không câu giải thích (ghi nhớ UI 1–3 từ). */
export const TAX_RATE_COPY = {
  pageTitle: "Thuế suất GTGT",
  notFoundTitle: "Không có dữ liệu",
  notFoundDescription: "Không tải được thuế suất.",
  forbiddenDescription: "Không có quyền xem thuế suất.",
  noReadDescription: "Không có quyền xem thuế suất.",
  createAria: "Tạo mới kỳ thuế suất",
  addTitle: "Thêm kỳ thuế suất",
  editTitle: "Sửa kỳ thuế suất",
  save: "Lưu",
  edit: "Sửa",
  delete: "Xoá",
  deleteTitle: "Xoá kỳ thuế suất?",
  deleteConfirm: "Xoá kỳ",
  saved: "Đã lưu kỳ thuế suất",
  deleted: "Đã xoá kỳ thuế suất",
  empty: "Chưa có kỳ nào",
  rowActions: (taxClass: string, from: string) => `Thao tác với kỳ ${taxClass} từ ${from}`,
  col: {
    taxClass: "Nhóm thuế",
    baseRate: "Thuế suất gốc",
    rate: "Thuế suất",
    from: "Từ ngày",
    to: "Đến ngày",
    note: "Ghi chú",
    state: "Trạng thái",
  },
  state: { PAST: "Đã qua", CURRENT: "Đang áp dụng", UPCOMING: "Sắp tới" },
  /** Nhóm thuế BE `TaxClass` (cùng nhãn `PRODUCT_LABELS.taxClass`). */
  taxClass: { STANDARD: "Tiêu chuẩn", REDUCED: "Giảm thuế", EXEMPT: "Miễn thuế" } as Record<
    string,
    string
  >,
  errors: {
    TAX_RATE_PERIOD_OVERLAP: "Trùng ngày với kỳ khác",
    TAX_RATE_PERIOD_STARTED: "Kỳ đã bắt đầu",
    TAX_RATE_PERIOD_NOT_FOUND: "Kỳ không còn",
    TAX_RATE_PERIOD_INVALID: "Dữ liệu chưa hợp lệ",
  } as Record<string, string>,
  failed: "Không lưu được",
} as const;

export const taxClassLabel = (code: string) => TAX_RATE_COPY.taxClass[code] ?? code;
