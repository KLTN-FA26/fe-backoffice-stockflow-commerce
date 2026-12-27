/**
 * Trang "Kho mẫu" (docs 12 §4.13, BR-27, BR-28; BE `DesignLibraryItemController`, `DesignLibraryTextController`,
 * `DesignLibraryGroupController`): nền lặp, hình và mẫu chữ khách dùng trong studio. Nền và hình thêm từ file SVG, mẫu
 * chữ soạn trên màn riêng; mẫu mới thì đang ẩn, khách chỉ thấy mẫu đang hiện. Chữ của màn soạn: `labels-text-template`.
 */
export const DESIGN_LIBRARY_KINDS = ["BACKGROUND", "ELEMENT", "TEXT"] as const;
export type DesignLibraryKind = (typeof DESIGN_LIBRARY_KINDS)[number];
/** Loại vẽ từ file SVG; mẫu chữ (`TEXT`) có API và màn soạn riêng. */
export const DESIGN_LIBRARY_DRAWING_KINDS = ["BACKGROUND", "ELEMENT"] as const;
export type DesignLibraryDrawingKind = (typeof DESIGN_LIBRARY_DRAWING_KINDS)[number];

/** Tab của trang: ba loại trên và "Mẫu", ghép từ ba loại đó (`labels-library-sample`). */
export const DESIGN_LIBRARY_SAMPLE = "SAMPLE";
export const DESIGN_LIBRARY_TABS = [...DESIGN_LIBRARY_KINDS, DESIGN_LIBRARY_SAMPLE] as const;
export type DesignLibraryTab = (typeof DESIGN_LIBRARY_TABS)[number];

export const DESIGN_LIBRARY_STATUSES = ["ACTIVE", "INACTIVE"] as const;
export type DesignLibraryStatus = (typeof DESIGN_LIBRARY_STATUSES)[number];

/** Giới hạn của BE: `DesignLibraryItemRequest` / `DesignLibraryGroupRequest`, nền và hình 1–4 màu (BR-27), chữ 1–6 màu (BR-28). */
export const DESIGN_LIBRARY_LIMITS = {
  nameMax: 100,
  groupNameMax: 60,
  maxColours: { BACKGROUND: 4, ELEMENT: 4, TEXT: 6 },
  sortOrderMax: 1_000_000,
} as const;

/** Xem trước nền: lặp 3 × 3 để thấy mối nối giữa các ô. */
export const LIBRARY_PREVIEW_REPEAT = 3;

export const DESIGN_LIBRARY_KIND_LABELS: Readonly<Record<DesignLibraryKind, string>> = {
  BACKGROUND: "Nền",
  ELEMENT: "Hình",
  TEXT: "Chữ",
};

export const DESIGN_LIBRARY_STATUS_LABELS: Readonly<Record<DesignLibraryStatus, string>> = {
  ACTIVE: "Đang hiện",
  INACTIVE: "Đang ẩn",
};

export const DESIGN_LIBRARY_STORAGE_KEYS = {
  config: "stockflow:admin:design-library:config",
  columns: "stockflow:admin:design-library:columns",
} as const;

export const DESIGN_LIBRARY_LABELS = {
  navLabel: "Kho mẫu",
  pageTitle: "Kho mẫu",
  tabsLabel: "Loại mẫu",
  noun: "mẫu",
  createAria: "Tạo mới mẫu",
  createTooltip: {
    BACKGROUND: "Thêm mẫu từ file SVG",
    ELEMENT: "Thêm mẫu từ file SVG",
    TEXT: "Soạn mẫu chữ mới",
  },
  createDenied: "Bạn không có quyền thêm mẫu",
  updateDenied: "Bạn không có quyền sửa mẫu",
  deleteDenied: "Bạn không có quyền xoá mẫu",
  search: "Tìm mẫu theo tên…",
  columnSearch: "Tìm theo tên",
  filterSearch: "Tìm…",
  filterEmpty: "Không có lựa chọn",
  emptyTitle: {
    BACKGROUND: "Chưa có nền nào",
    ELEMENT: "Chưa có hình nào",
    TEXT: "Chưa có mẫu chữ nào",
  },
  emptyDescription: {
    BACKGROUND: "Thêm mẫu từ file SVG, xem trước rồi bấm Hiện để khách dùng trong studio.",
    ELEMENT: "Thêm mẫu từ file SVG, xem trước rồi bấm Hiện để khách dùng trong studio.",
    TEXT: "Bấm Tạo mới để soạn mẫu, rồi bấm Hiện để khách dùng trong studio.",
  },
  col: {
    drawing: "Mẫu",
    name: "Tên",
    group: "Nhóm",
    colourCount: "Số màu",
    status: "Trạng thái",
    sortOrder: "Thứ tự",
    lastModifiedAt: "Cập nhật",
    actions: "Thao tác",
  },
  colours: (count: number) => `${count} màu`,
  // Chip của thanh cấu hình
  chipSearch: "Tìm kiếm chính",
  pageOnlyNote: "Khoảng thứ tự và ngày cập nhật chỉ lọc trong trang đang xem.",
  chipUnknownGroup: "Nhóm không còn",
  // Menu của dòng
  rowMenu: (name: string) => `Thao tác — ${name}`,
  edit: "Sửa",
  replace: "Thay file SVG",
  download: "Tải file gốc",
  show: "Hiện",
  hide: "Ẩn",
  remove: "Xoá",
  // Form thêm / sửa
  createTitle: { BACKGROUND: "Thêm nền", ELEMENT: "Thêm hình" },
  editTitle: (name: string) => `Sửa mẫu ${name}`,
  file: "File SVG",
  fileHint: "SVG, tối đa 1 MB, 1–4 màu, nét đã chuyển thành hình. Chỗ mảnh nhất nên từ 0,5 mm.",
  fileNotSvg: "Chỉ nhận file .svg.",
  fileRequired: "Chọn file SVG",
  reading: "Đang đọc file…",
  problemsTitle: "File chưa dùng được:",
  previewLabel: "Xem trước mẫu",
  coloursOf: "Màu trong file",
  name: "Tên mẫu",
  group: "Nhóm",
  groupPlaceholder: "Chọn nhóm",
  sortOrder: "Thứ tự hiện",
  sortOrderHint: "Số nhỏ đứng trước trong nhóm.",
  create: "Thêm mẫu",
  save: "Lưu",
  created: "Đã thêm mẫu. Mẫu đang ẩn, bấm Hiện để khách thấy.",
  saved: "Đã lưu mẫu",
  // Thay file
  replaceTitle: (name: string) => `Thay file của mẫu ${name}`,
  replaceNote: "Thiết kế khách đã làm giữ nguyên hình cũ. Chỉ lượt dùng sau đó mới lấy hình mới.",
  replaceSubmit: "Thay file",
  replaced: "Đã thay file của mẫu",
  drawingNow: "Đang dùng",
  drawingNext: "File mới",
  drawingNextEmpty: "Chưa chọn file",
  // Hiện / ẩn / xoá
  shown: (name: string) => `Khách đã thấy mẫu ${name} trong studio`,
  hidden: (name: string) => `Đã ẩn mẫu ${name}`,
  deleteTitle: (name: string) => `Xoá mẫu ${name}?`,
  deleteDescription:
    "Mẫu bị xoá hẳn khỏi kho. Thiết kế khách đã dùng mẫu này không đổi vì đã giữ hình riêng.",
  deleted: (name: string) => `Đã xoá mẫu ${name}`,
  // Nhóm
  groups: "Nhóm mẫu",
  groupsTitle: { BACKGROUND: "Nhóm nền", ELEMENT: "Nhóm hình", TEXT: "Nhóm chữ" },
  groupsDescription:
    "Nhóm và thứ tự hiện trong studio. Nhóm chưa có mẫu đang hiện thì khách không thấy.",
  groupName: "Tên nhóm",
  groupOrder: "Thứ tự",
  groupItems: (count: number) => `${count} mẫu`,
  groupAdd: "Thêm nhóm",
  groupSaveAria: (name: string) => `Lưu nhóm ${name}`,
  groupSave: "Lưu",
  groupNameAria: (name: string) => `Tên nhóm ${name}`,
  groupOrderAria: (name: string) => `Thứ tự nhóm ${name}`,
  groupNewName: "Tên nhóm mới",
  groupNewOrder: "Thứ tự nhóm mới",
  groupCreated: "Đã thêm nhóm",
  groupSaved: "Đã lưu nhóm",
  groupsLoading: "Đang tải nhóm…",
  // Kiểm trên form
  required: "Không được để trống",
  tooLong: (max: number) => `Tối đa ${max} ký tự`,
  wholeNumber: "Nhập số nguyên từ 0",
} as const;

export const DESIGN_LIBRARY_ERROR_COPY = {
  pageTitle: DESIGN_LIBRARY_LABELS.pageTitle,
  notFoundTitle: "Không tìm thấy kho mẫu",
  notFoundDescription: "Kho mẫu chưa sẵn sàng trên máy chủ này.",
  forbiddenDescription: "Bạn không có quyền xem kho mẫu.",
  noReadDescription: "Bạn không có quyền xem danh sách mẫu.",
} as const;

/** Câu cho lỗi mà màn cần nói riêng; lỗi khác dùng câu tiếng Việt của BE. */
export const DESIGN_LIBRARY_ERROR_MESSAGES: Readonly<Record<string, string>> = {
  OPTIMISTIC_LOCK: "Mẫu vừa được người khác sửa, đã tải lại.",
  DESIGN_LIBRARY_ITEM_NOT_FOUND: "Mẫu không còn trong kho, đã tải lại.",
  DESIGN_LIBRARY_GROUP_NOT_FOUND: "Nhóm này không còn, chọn nhóm khác.",
  DESIGN_LIBRARY_NAME_TAKEN: "Tên này đã có.",
};
