/**
 * Cấu hình in: cách in (FE-01 §2, FE-02 §B1) — mã BE và nhãn tiếng Việt. BE nhánh feat/design-print-methods
 * (`PrintMethodController`, `PrintMethodRequest/Response`). Không import gì từ phần còn lại của `src/`.
 */

/** Trạng thái cách in, loại sản phẩm in (`ACTIVE` / `INACTIVE`). Không xoá được, chỉ bật / tắt. */
export const PRINT_METHOD_STATUSES = ["ACTIVE", "INACTIVE"] as const;
export type PrintMethodStatus = (typeof PRINT_METHOD_STATUSES)[number];
export const PRINT_METHOD_STATUS_LABELS: Readonly<Record<PrintMethodStatus, string>> = {
  ACTIVE: "Đang dùng",
  INACTIVE: "Đã tắt",
};
/** Khoá `lib/status-map` cho chấm trạng thái. */
export const PRINT_METHOD_STATUS_TONE_KEY: Readonly<Record<PrintMethodStatus, string>> = {
  ACTIVE: "ACTIVE",
  INACTIVE: "CLOSED",
};

export const INK_MODES = ["SPOT", "PROCESS", "PROCESS_SPOT"] as const;
export const INK_MODE_LABELS: Readonly<Record<string, string>> = {
  SPOT: "Mực pha",
  PROCESS: "4 màu CMYK",
  PROCESS_SPOT: "CMYK và mực pha",
};

export const TONE_MODES = ["SOLID", "TINT", "PHOTO"] as const;
export const TONE_MODE_LABELS: Readonly<Record<string, string>> = {
  SOLID: "Màu đặc",
  TINT: "Có sắc độ",
  PHOTO: "Ảnh chụp",
};

export const OVER_LIMIT_POLICIES = ["BLOCK", "REVIEW"] as const;

export const TAPERED_CUP_ARTWORKS = ["FLAT_DEVELOPED", "RECT_MEDIAN"] as const;
/**
 * Dạng file thân ly côn theo cách in (BE `PrintArtwork`): hình quạt khi in tờ phẳng rồi cuốn ly, chữ nhật theo đường
 * giữa thân khi in lên ly đã thành hình (xưởng tự bẻ cong). Nói theo cách in, không theo hình học.
 */
export const TAPERED_CUP_ARTWORK_LABELS: Readonly<Record<string, string>> = {
  FLAT_DEVELOPED: "Hình quạt",
  RECT_MEDIAN: "Chữ nhật",
};
/** Dòng thứ hai của mỗi kiểu khuôn trong ô chọn: cách in đi với nó (ô đã chọn chỉ hiện tên ngắn). */
export const TAPERED_CUP_ARTWORK_DETAILS: Readonly<Record<string, string>> = {
  FLAT_DEVELOPED: "In tờ phẳng rồi cuốn thành ly · offset, flexo",
  RECT_MEDIAN: "In lên ly thành phẩm · in lụa, offset khô",
};

/** Giới hạn BE kiểm (`PrintMethodRequest`, `PRINT_RULE_INVALID`) — màn hình báo trước, BE vẫn kiểm lại. */
export const PRINT_METHOD_LIMITS = {
  codePattern: /^[A-Z][A-Z0-9_]{0,31}$/,
  nameMax: 100,
  maxColours: [1, 12] as const,
  leadTimeDays: [1, 365] as const,
  customerNoteMax: 500,
  noteMax: 500,
  /** mm / pt có 2 chữ số thập phân. */
  decimalPattern: /^\d{1,3}(\.\d{1,2})?$/,
} as const;

/** Chữ màn cách in (`/admin/print-methods`). */
export const PRINT_METHOD_LABELS = {
  navLabel: "Cách in",
  listTitle: "Cách in",
  noun: "cách in",
  emptyTitle: "Chưa có cách in",
  emptyDescription: "Thêm cách in để khách chọn khi thiết kế (in lụa, offset, flexo…).",
  noResults: "Không có cách in nào khớp bộ lọc",
  clearFilters: "Bỏ bộ lọc",
  createTooltip: "Tạo cách in mới",
  createDenied: "Bạn không có quyền tạo cách in",
  createAria: "Tạo mới cách in",
  newTitle: "Tạo cách in",
  colCode: "Mã",
  colName: "Tên",
  colInk: "Kiểu mực",
  colColours: "Tối đa màu",
  colPolicy: "Vượt màu",
  colOrder: "Đặt hàng",
  colStatus: "Trạng thái",
  colActions: "Thao tác",
  view: "Xem / sửa",
  activate: "Bật lại",
  deactivate: "Tắt cách in",
  /** "Từ 1.000 cái · 5 ngày" — bỏ phần nào chưa khai. */
  orderMin: (pieces: string) => `Từ ${pieces} cái`,
  orderLead: (days: number) => `${days} ngày`,
  notDeclared: "Chưa khai",
  // Form
  sectionGeneral: "Thông tin chung",
  sectionInk: "Mực và màu",
  sectionDetail: "Nét và chữ nhỏ nhất",
  sectionOrder: "Đặt hàng và thời gian",
  code: "Mã cách in",
  codeHint: "Chữ in hoa, số, dấu _ (vd SCREEN). Không đổi được sau khi tạo.",
  name: "Tên cách in",
  sortOrder: "Thứ tự hiện",
  customerNote: "Ghi chú cho khách",
  customerNoteHint: "Khách thấy dưới tên cách in. Để trống = không có.",
  inkMode: "Kiểu mực",
  maxColours: "Tối đa màu",
  whiteInk: "Có mực trắng",
  whiteCounts: "Trắng tính là một màu",
  whiteUnderbase: "Cho lót trắng",
  specialInks: "Cho mực đặc biệt (nhũ, dạ quang…)",
  toneMode: "Kiểu tông",
  overLimitPolicy: "Khi vượt số màu",
  overLimitHint:
    "Chặn: khách không gửi được. Cần soát: gửi được, Điều phối duyệt vượt phải ghi lý do.",
  taperedCupArtwork: "Dạng file ly côn",
  minLineMm: "Nét nhỏ nhất (mm)",
  minTextPt: "Chữ nhỏ nhất (pt)",
  minReverseLineMm: "Nét trắng trên nền nhỏ nhất (mm)",
  minReverseTextPt: "Chữ trắng trên nền nhỏ nhất (pt)",
  minOrderQuantity: "Số lượng tối thiểu (cái)",
  minOrderQuantityHint:
    "Chỉ để cảnh báo, không chặn đặt hàng, không vào giá. Để trống = chưa khai.",
  leadTimeDays: "Thời gian làm (ngày làm việc)",
  leadTimeDaysHint: "Nói “khoảng”, không tự tính ngày giao. Để trống = chưa khai.",
  note: "Lý do thay đổi (ghi vào lịch sử)",
  save: "Lưu",
  create: "Tạo cách in",
  creating: "Đang tạo...",
  cancel: "Huỷ",
  // Wizard tạo cách in — cùng bố cục wizard sản phẩm (stepper trái, thanh dưới cố định)
  wizardProcess: "Quy trình",
  wizardSummary: "Ma trận điền ở bước cuối, sửa được sau khi tạo",
  wizardStepsAria: "Các bước tạo cách in",
  wizardNext: "Tiếp tục",
  wizardBack: "Quay lại",
  wizardStep: (index: number, total: number, label: string) => `Bước ${index}/${total} · ${label}`,
  stepGeneral: "Thông tin chung",
  stepInk: "Mực và màu",
  stepDetail: "Nét và chữ",
  stepOrder: "Đặt hàng",
  stepMatrix: "Ma trận & tạo",
  stepIssuesTitle: "Cần xử lý trước khi tiếp tục",
  usage: "Đang dùng ở",
  usageText: (variants: number, designs: string, pending: string, warehouses: string) =>
    `${variants} quy cách · ${designs} bản thiết kế · ${pending} bản chờ duyệt · ${warehouses} kho in`,
  unknown: "không rõ",
  statusTitle: (activate: boolean) => (activate ? "Bật lại cách in?" : "Tắt cách in?"),
  statusDescription: (activate: boolean) =>
    activate
      ? "Khách lại chọn được cách in này ở những mẫu ma trận cho phép."
      : "Bản nháp đang dùng cách in này phải chọn lại; bản đã duyệt giữ nguyên.",
  statusNote: "Lý do (tuỳ chọn, ghi vào lịch sử)",
  // Toast / lỗi
  created: "Đã tạo cách in",
  saved: "Đã lưu cách in",
  activated: "Đã bật lại cách in",
  deactivated: "Đã tắt cách in",
  stale: "Dữ liệu đã đổi ở nơi khác — đã tải lại, xem lại rồi lưu.",
  notFoundTitle: "Không tìm thấy cách in",
  notFoundDescription: "Cách in không tồn tại hoặc đường dẫn không hợp lệ.",
  backToList: "Về danh sách cách in",
  required: "Bắt buộc",
  codeInvalid: "Chữ in hoa, số, dấu _, bắt đầu bằng chữ, tối đa 32 ký tự",
  wholeBetween: (min: number, max: number) => `Số nguyên từ ${min} đến ${max}`,
  wholeFrom: (min: number) => `Số nguyên từ ${min}`,
  decimal: "Số tối đa 2 chữ số thập phân",
  tooLong: (max: number) => `Tối đa ${max} ký tự`,
  filterCode: "Tìm theo mã…",
  filterName: "Tìm theo tên…",
  filterSearch: "Tìm…",
  filterEmpty: "Không có lựa chọn",
  errorCopy: {
    pageTitle: "Cách in",
    notFoundTitle: "Không tìm thấy cách in",
    notFoundDescription: "Cách in không tồn tại hoặc đường dẫn không hợp lệ.",
    forbiddenDescription: "Bạn không có quyền xem cấu hình in.",
    noReadDescription: "Bạn không có quyền xem cấu hình in.",
  },
} as const;

/** Lỗi BE của cấu hình in → câu tiếng Việt (FE-02 §B1). */
export const PRINT_METHOD_ERROR_MESSAGES: Readonly<Record<string, string>> = {
  PRINT_METHOD_CODE_TAKEN: "Mã cách in đã có.",
  PRINT_METHOD_NAME_TAKEN: "Tên cách in đã có.",
  PRINT_METHOD_NOT_FOUND: "Không tìm thấy cách in.",
  PRINT_RULE_INVALID: "Có ô chưa đúng luật — xem lỗi ở từng ô.",
  OPTIMISTIC_LOCK: PRINT_METHOD_LABELS.stale,
};

/** Hình dạng sản phẩm in (`shape`). */
export const PRINT_SHAPES = ["CUP", "BAG", "BOX"] as const;
export const PRINT_SHAPE_LABELS: Readonly<Record<string, string>> = {
  CUP: "Ly",
  BAG: "Túi",
  BOX: "Hộp",
};

/** Kiểu vùng in theo thứ tự cột ma trận. */
export const PRINT_LAYOUTS = ["ONE_SIDE", "TWO_SIDES", "FULL_WRAP"] as const;
/** Kiểu vùng in của hộp nói theo mặt được in: "Một mặt" không cho biết đó là nắp. */
export const PRINT_BOX_LAYOUT_LABELS: Readonly<Record<string, string>> = {
  ONE_SIDE: "Mặt nắp",
  TWO_SIDES: "Mặt nắp và mặt trước",
  FULL_WRAP: "Cả sáu mặt",
};

/** Khe nối của ly in quấn quanh thân (`seamMode`). */
export const SEAM_MODES = ["GAP", "OVERLAP", "GLUE"] as const;
export const SEAM_MODE_LABELS: Readonly<Record<string, string>> = {
  GAP: "Khe hở",
  OVERLAP: "Chồng mép",
  GLUE: "Dán keo",
};

/** Chữ bảng ma trận cách in × loại sản phẩm in × kiểu vùng in (FE-02 §B1 `cells`, FE-01 §2). */
export const PRINT_MATRIX_LABELS = {
  title: "Ma trận in",
  description:
    "Mỗi ô: cách in này có in được kiểu vùng in đó trên loại sản phẩm đó không, với số đo nào. Lưu cùng đặc tả.",
  colType: "Loại sản phẩm in",
  emptyTypes: "Chưa có loại sản phẩm in nào đang dùng.",
  typesUnavailable: "Không đọc được danh sách loại sản phẩm in — chỉ xem được các ô đã lưu.",
  typeInactive: "Đã tắt",
  enable: (type: string, layout: string) => `In ${layout} trên ${type}`,
  edit: "Sửa số đo",
  off: "Không in",
  needsValues: "Thiếu số đo",
  summaryColours: (n: number) => `${n} màu`,
  summaryFrame: (w: string, h: string | null) => (h ? `Khung ${w}×${h} mm` : `Khung ${w} mm`),
  summarySeam: (mode: string, gap: string) => `${mode} ${gap} mm`,
  summaryBleed: (mm: string) => `Tràn ${mm} mm`,
  cellTitle: (type: string, layout: string) => `${type} · ${layout}`,
  maxColours: "Tối đa màu",
  maxColoursHint: (max: number) => `Trống = theo cách in (${max}). Không vượt ${max}.`,
  frameWidthMm: "Khung rộng (mm)",
  frameHeightMm: "Khung cao (mm)",
  frameHeightHint: "Trống = cao bằng dải in.",
  seamMode: "Khe nối",
  seamGapMm: "Độ rộng khe (mm)",
  safeTopMm: "Lề an toàn trên (mm)",
  safeBottomMm: "Lề an toàn dưới (mm)",
  safeSideMm: "Lề an toàn cạnh (mm)",
  bleedMm: "Lề tràn (mm)",
  apply: "Áp dụng",
  frameRequired: "Ly in một / hai mặt cần khung rộng",
  seamRequired: "Ly in quấn quanh thân cần khe nối",
  seamGapRequired: "Khe nối cần độ rộng",
  gapPositive: "Khe hở phải lớn hơn 0 mm",
  coloursOver: (max: number) => `Không vượt ${max} màu của cách in`,
  cellErrors: "Có ô ma trận chưa đúng — xem ô tô đỏ.",
  // Xem trước tác động (FE-02 §B1 /impact)
  impactTitle: "Lưu thay đổi cách in?",
  impactDescription: "Tác động lên các mẫu và bản thiết kế đang dùng cách in này:",
  impactLoading: "Đang tính tác động…",
  impactLosing: (templates: number, variants: number) =>
    `${templates} mẫu (${variants} quy cách) mất cách in này ở một kiểu vùng in`,
  impactChanging: (templates: number, variants: number) =>
    `${templates} mẫu (${variants} quy cách) đổi luật in — file đã xuất thành cũ`,
  impactGaining: (templates: number, variants: number) =>
    `${templates} mẫu (${variants} quy cách) có thêm cách in này`,
  impactPending: (count: string) => `Bản chờ duyệt có thể phải xuất lại: ${count}`,
  impactNone: "Không mẫu nào mất, đổi hay thêm cách in.",
  impactFailed: "Không tính được tác động — vẫn lưu được.",
  confirmSave: "Lưu",
} as const;

/**
 * Nền của chất liệu in (BE `PrintMaterialTone`): quyết định hai luật phụ thuộc chất liệu. Chất liệu là dữ liệu — trang
 * "Chất liệu in" (chủ sản phẩm chốt 2026-12-20), không còn danh sách viết cứng ở FE.
 */
export const PRINT_MATERIAL_TONES = ["WHITE", "DARK", "OTHER"] as const;
export const PRINT_MATERIAL_TONE_LABELS: Readonly<Record<string, string>> = {
  WHITE: "Nền trắng",
  DARK: "Nền sẫm",
  OTHER: "Nền khác",
};
/** Dòng giải thích dưới từng nền trong ô chọn. */
export const PRINT_MATERIAL_TONE_DETAILS: Readonly<Record<string, string>> = {
  WHITE: "Màu trắng là màu giấy: không tính là một màu mực",
  DARK: "Màu trắng / rất nhạt khó lên: khách được nhắc khi thiết kế",
  OTHER: "Màu trắng in bằng mực trắng, tính là một màu (vd nhựa trong)",
};

/** Vì sao một mẫu chưa thuộc loại sản phẩm in đang dùng nào (`problem`, FE-02 §2). */
export const PRINT_TYPE_PROBLEM_LABELS: Readonly<Record<string, string>> = {
  NO_MODEL: "Mẫu chưa có model 3D",
  MANUAL_TYPE_INACTIVE: "Loại gán tay đã tắt",
  MANUAL_TYPE_OTHER_SHAPE: "Loại gán tay khác hình dạng",
  NO_ACTIVE_TYPE: "Không có loại nào khớp chất liệu",
};

/** Nguồn loại của quy cách (`source`). */
export const PRINT_TYPE_SOURCE_LABELS: Readonly<Record<string, string>> = {
  MANUAL: "Gán tay",
  AUTOMATIC: "Tự khớp",
};

/** Chữ màn loại sản phẩm in (`/admin/print-product-types`, FE-02 §B2). */
export const PRINT_TYPE_LABELS = {
  navLabel: "Loại sản phẩm in",
  listTitle: "Loại sản phẩm in",
  tabTypes: "Loại sản phẩm in",
  tabUnmatched: "Mẫu chưa có loại",
  tabsLabel: "Loại sản phẩm in và mẫu chưa có loại",
  createAria: "Tạo mới loại sản phẩm in",
  createTooltip: "Tạo loại sản phẩm in mới",
  createDenied: "Bạn không có quyền tạo loại sản phẩm in",
  emptyTitle: "Chưa có loại sản phẩm in",
  noResults: "Không có loại nào khớp bộ lọc",
  clearFilters: "Bỏ bộ lọc",
  emptyDescription: "Thêm loại (ly giấy trắng, túi kraft…) để ma trận cách in biết in được gì.",
  unmatchedEmpty: "Mọi mẫu đã có loại",
  unmatchedDescription:
    "Mẫu đang không khớp loại sản phẩm in nào — khách không chọn được cách in cho mẫu này.",
  colCode: "Mã",
  colName: "Tên",
  colShape: "Hình dạng",
  colMaterials: "Chất liệu",
  colVariants: "Số quy cách",
  colStatus: "Trạng thái",
  colActions: "Thao tác",
  colTemplate: "Mẫu",
  colVariant: "Quy cách",
  colMaterial: "Chất liệu model",
  colProblem: "Lý do",
  colManual: "Loại gán tay",
  colSource: "Nguồn",
  edit: "Sửa",
  members: "Xem quy cách",
  activate: "Bật lại",
  deactivate: "Tắt loại",
  assign: "Gán loại",
  unassign: "Bỏ gán tay",
  // Form
  createTitle: "Tạo loại sản phẩm in",
  editTitle: (name: string) => `Sửa loại ${name}`,
  code: "Mã loại",
  codeHint: "Chữ in hoa, số, dấu _ (vd CUP_PAPER_WHITE). Không đổi được sau khi tạo.",
  shape: "Hình dạng",
  shapeHint: "Không đổi được sau khi tạo.",
  name: "Tên loại",
  sortOrder: "Thứ tự hiện",
  materials: "Chất liệu tự khớp",
  materialsHint: "Mẫu có model 3D mang chất liệu này tự thuộc loại này.",
  note: "Lý do (ghi vào lịch sử)",
  save: "Lưu",
  create: "Tạo loại",
  // Bật / tắt
  statusTitle: (activate: boolean) =>
    activate ? "Bật lại loại sản phẩm in?" : "Tắt loại sản phẩm in?",
  statusDescription: (activate: boolean) =>
    activate
      ? "Mẫu khớp chất liệu lại thuộc loại này."
      : "Tắt thì không khớp nữa, kể cả quy cách gán tay — ô ma trận của loại không dùng được.",
  // Quy cách thuộc loại
  membersTitle: (name: string) => `Quy cách thuộc ${name}`,
  membersEmpty: "Chưa có quy cách nào thuộc loại này.",
  // Gán tay
  assignTitle: (sku: string) => `Gán loại cho quy cách ${sku}`,
  assignDescription:
    "Quy cách sẽ theo loại này thay cho loại tự khớp. Chỉ chọn được loại cùng hình dạng.",
  assignType: "Loại sản phẩm in",
  assignNoType: "Không có loại đang dùng cùng hình dạng.",
  unassignTitle: (sku: string) => `Bỏ gán tay cho ${sku}?`,
  unassignDescription: "Quy cách quay về loại tự khớp theo chất liệu của model.",
  // Toast
  created: "Đã tạo loại sản phẩm in",
  saved: "Đã lưu loại sản phẩm in",
  activated: "Đã bật lại loại sản phẩm in",
  deactivated: "Đã tắt loại sản phẩm in",
  assigned: "Đã gán loại cho quy cách",
  unassigned: "Đã bỏ gán tay",
  errorCopy: {
    pageTitle: "Loại sản phẩm in",
    notFoundTitle: "Không tìm thấy loại sản phẩm in",
    notFoundDescription: "Loại không tồn tại hoặc đường dẫn không hợp lệ.",
    forbiddenDescription: "Bạn không có quyền xem cấu hình in.",
    noReadDescription: "Bạn không có quyền xem cấu hình in.",
  },
} as const;

/** Lỗi BE của loại sản phẩm in / gán tay (FE-02 §B2). */
export const PRINT_TYPE_ERROR_MESSAGES: Readonly<Record<string, string>> = {
  PRINT_PRODUCT_TYPE_CODE_TAKEN: "Mã loại đã có.",
  PRINT_PRODUCT_TYPE_NAME_TAKEN: "Tên loại đã có.",
  PRINT_PRODUCT_TYPE_MATERIAL_TAKEN: "Chất liệu đã thuộc một loại đang dùng khác cùng hình dạng.",
  PRINT_PRODUCT_TYPE_INACTIVE: "Loại này đã tắt — chọn loại đang dùng.",
  PRINT_PRODUCT_TYPE_NOT_FOUND: "Không tìm thấy loại sản phẩm in.",
  PRINT_VARIANT_TYPE_NOT_FOUND: "Quy cách không còn gán tay.",
  PRINT_RULE_INVALID: "Có ô chưa đúng luật — xem lỗi ở từng ô.",
  OPTIMISTIC_LOCK: "Dữ liệu đã đổi ở nơi khác — đã tải lại, xem lại rồi lưu.",
};

/** Nguồn của từng giá trị trong một lựa chọn in (`PrintOption.sources`, FE-02 §B5). Không còn `TEMPLATE`. */
export const PRINT_VALUE_SOURCE_LABELS: Readonly<Record<string, string>> = {
  METHOD: "Cách in",
  MATRIX: "Ma trận",
  EXCEPTION: "Ngoại lệ",
};

/** Vì sao một ô đáng lẽ được cho mà chưa dùng được (`incomplete[].problem`, FE-02 §2). */
export const PRINT_INCOMPLETE_LABELS: Readonly<Record<string, string>> = {
  NO_MODEL: "Mẫu chưa có model 3D",
  VALUES: "Thiếu số đo",
  GEOMETRY: "Số đo không hợp hình",
  BAND: "Khung không vừa dải in",
};

/** Chữ màn tra quy cách và ngoại lệ theo quy cách (`/admin/print-rules`, FE-02 §B3, §B5). */
export const PRINT_RULES_LABELS = {
  navLabel: "Tra quy cách in",
  title: "Tra quy cách in",
  skuLabel: "SKU quy cách",
  skuPlaceholder: "Tra SKU quy cách, vd LY-GIAY-DEMO-12OZ",
  prompt: "Nhập SKU quy cách",
  promptDescription:
    "Gõ SKU ở ô tìm phía trên để xem các lựa chọn in của từng mẫu và giá trị lấy từ đâu.",
  notFound: "Không có quy cách này",
  notFoundDescription: "Kiểm tra lại SKU — phải đúng cả mã, vd LY-GIAY-DEMO-12OZ.",
  loading: "Đang tra quy cách…",
  template: (code: string, name: string) => `Mẫu ${code} · ${name}`,
  templateInactive: "Mẫu đang tắt",
  type: "Loại sản phẩm in",
  typeSource: "Nguồn loại",
  noType: "Chưa thuộc loại nào",
  options: "Lựa chọn in",
  material: "Chất liệu",
  /** Mực, nét và chữ của từng cách in: nội dung phụ dưới bảng lựa chọn in (backoffice-erp-ui B15). */
  more: "Xem thêm: mực, nét và chữ nhỏ nhất",
  moreClose: "Thu gọn",
  yes: "Có",
  no: "Không",
  // Quy cách chưa có mẫu in nào
  noTemplates: "Chưa có cấu hình in",
  noTemplatesDescription: "Quy cách này chưa có mẫu in nên khách chưa thiết kế được.",
  openConfig: "Mở cấu hình in",
  loadFailed: "Không đọc được quy cách in.",
  retry: "Thử lại",
  /** Mục trên trang chi tiết biến thể. */
  sectionTitle: "Quy cách in",
  sectionForbidden: "Bạn không có quyền xem quy cách in.",
  noOptions: "Mẫu chưa có lựa chọn in nào — khách không gửi duyệt được.",
  colOption: "Cách in · kiểu vùng in",
  colColours: "Tối đa màu",
  colFrame: "Khung / khe",
  colSafe: "Lề an toàn",
  colBleed: "Lề tràn",
  colOrder: "Đặt hàng",
  incomplete: "Ô chưa dùng được",
  // Ngoại lệ
  exceptions: "Ngoại lệ theo quy cách",
  exceptionsDescription:
    "Sửa một ô ma trận cho riêng quy cách này, có lý do. Thay cho “Chỉ in đen” cũ: tối đa 1 màu.",
  exceptionsEmpty: "Chưa có ngoại lệ",
  addException: "Thêm ngoại lệ",
  editException: "Sửa",
  deleteException: "Xoá",
  colMethod: "Cách in",
  colLayout: "Kiểu vùng in",
  colAllowed: "Cho in",
  colOverride: "Giá trị riêng",
  colReason: "Lý do",
  colActions: "Thao tác",
  allowedYes: "Cho",
  allowedNo: "Không cho",
  followMatrix: "Theo ma trận",
  // Giá trị riêng của ngoại lệ, viết gọn trong một ô bảng
  overrideColours: (n: number) => `${n} màu`,
  overrideFrame: (width: number, height: number) => `khung ${width}×${height} mm`,
  overrideFrameWidth: (width: number) => `khung ${width} mm`,
  overrideFrameHeight: (height: number) => `khung cao ${height} mm`,
  overrideGap: (gap: number) => `khe ${gap} mm`,
  overrideSafeTop: (mm: number) => `lề trên ${mm} mm`,
  overrideSafeBottom: (mm: number) => `lề dưới ${mm} mm`,
  overrideSafeSide: (mm: number) => `lề cạnh ${mm} mm`,
  overrideBleed: (mm: number) => `tràn ${mm} mm`,
  dialogCreate: "Thêm ngoại lệ theo quy cách",
  dialogEdit: "Sửa ngoại lệ theo quy cách",
  method: "Cách in",
  layout: "Kiểu vùng in",
  allowed: "Cho in ô này",
  allowedHint: "Bỏ tick = tắt ô cho quy cách này; khi đó không nhập giá trị nào.",
  valuesHint: "Trống = theo ô ma trận.",
  reason: "Lý do (bắt buộc)",
  reasonRequired: "Nhập lý do ngoại lệ",
  note: "Ghi chú lịch sử (tuỳ chọn)",
  save: "Lưu",
  deleteTitle: "Xoá ngoại lệ?",
  deleteDescription: "Ô này theo lại ma trận của cách in.",
  saved: "Đã lưu ngoại lệ",
  deleted: "Đã xoá ngoại lệ",
} as const;

export const PRINT_RULE_LIMITS = { reasonMax: 200 } as const;
