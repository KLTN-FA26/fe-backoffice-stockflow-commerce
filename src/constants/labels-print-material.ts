/**
 * Trang "Chất liệu in" (chủ sản phẩm chốt 2026-12-20, BE `PrintMaterialController`): chất liệu là dữ liệu, không viết
 * cứng. Mã chất liệu là tên vật liệu lưới in trong file 3D (`stock:<mã>`); "nền" quyết định hai luật phụ thuộc chất
 * liệu; lưu ý hiện cho khách trong studio.
 */
export const PRINT_MATERIAL_PAGE_LABELS = {
  navLabel: "Chất liệu in",
  listTitle: "Chất liệu in",
  createAria: "Tạo mới chất liệu in",
  createTooltip: "Tạo chất liệu in mới",
  createDenied: "Bạn không có quyền tạo chất liệu in",
  emptyTitle: "Chưa có chất liệu in",
  emptyDescription: "Thêm chất liệu (giấy trắng, kraft nâu…) để file 3D và loại sản phẩm in dùng.",
  noResults: "Không có chất liệu nào khớp bộ lọc.",
  clearFilters: "Bỏ bộ lọc",
  search: "Tìm chất liệu theo mã, tên hoặc lưu ý…",
  colCode: "Mã",
  colName: "Tên",
  colShape: "Dùng cho",
  colTone: "Nền",
  colNote: "Lưu ý cho khách",
  colTemplates: "Số mẫu dùng",
  colTypes: "Loại sản phẩm in",
  colStatus: "Trạng thái",
  colActions: "Thao tác",
  edit: "Sửa",
  activate: "Dùng lại",
  deactivate: "Ngừng dùng",
  history: "Xem lịch sử",
  // Form
  createTitle: "Tạo chất liệu in",
  editTitle: (name: string) => `Sửa chất liệu ${name}`,
  code: "Mã chất liệu",
  codeHint:
    "Chữ thường, số, dấu gạch (vd kraft-black). Người dựng 3D đặt tên vật liệu phần in là stock:<mã>. Không đổi được sau khi tạo.",
  codeInvalid: "Chữ thường, số, dấu gạch nối (vd kraft-black), tối đa 32 ký tự",
  shape: "Dùng cho",
  shapeHint: "Không đổi được sau khi tạo.",
  name: "Tên chất liệu",
  tone: "Nền",
  toneChanged:
    "Đổi nền là đổi cách đếm màu và cảnh báo của mọi bản thiết kế trên chất liệu này: bắt buộc ghi lý do.",
  customerNote: "Lưu ý cho khách (tuỳ chọn)",
  customerNoteHint: "Hiện trong studio dưới dòng lưu ý màu sắc, vd “Màu in trên kraft sẽ tối hơn”.",
  sortOrder: "Thứ tự hiện",
  note: "Lý do (ghi vào lịch sử)",
  noteRequired: "Đổi nền cần ghi lý do",
  save: "Lưu",
  create: "Tạo chất liệu",
  created: "Đã tạo chất liệu in",
  saved: "Đã lưu chất liệu in",
  // Bật / ngừng
  statusTitle: (activate: boolean) =>
    activate ? "Dùng lại chất liệu in?" : "Ngừng dùng chất liệu in?",
  statusDescription: (activate: boolean) =>
    activate
      ? "File 3D mới và loại sản phẩm in lại dùng được chất liệu này."
      : "File 3D mới và loại sản phẩm in mới không dùng được chất liệu này nữa. Cấu hình in và loại đang dùng vẫn chạy bình thường.",
  statusDone: (activate: boolean) =>
    activate ? "Đã dùng lại chất liệu" : "Đã ngừng dùng chất liệu",
  errorCopy: {
    pageTitle: "Chất liệu in",
    notFoundTitle: "Không tìm thấy",
    notFoundDescription: "Không đọc được danh sách chất liệu in.",
    forbiddenDescription: "Bạn không có quyền xem cấu hình in.",
    noReadDescription: "Bạn không có quyền xem cấu hình in.",
  },
} as const;

/** Khoá localStorage cột đang hiện (sở thích cá nhân). */
export const PRINT_MATERIAL_STORAGE_KEY = "stockflow:admin:print-materials:columns";

/** Lỗi BE của chất liệu in → câu tiếng Việt. */
export const PRINT_MATERIAL_ERROR_MESSAGES: Readonly<Record<string, string>> = {
  PRINT_MATERIAL_CODE_TAKEN: "Mã chất liệu đã có.",
  PRINT_MATERIAL_NAME_TAKEN: "Tên chất liệu đã có.",
  PRINT_MATERIAL_NOT_FOUND: "Chất liệu không còn — tải lại trang.",
  PRINT_RULE_INVALID: "Thông tin chưa hợp lệ, kiểm tra lại các ô.",
};
