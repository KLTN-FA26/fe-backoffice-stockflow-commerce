/**
 * Bước Nhân viên Sale xem trước bản khách gửi (FE-01 §3, FE-02 §B6) và nhãn thông tin in dùng chung cho màn duyệt —
 * BE nhánh feat/design-print-methods (`DesignSalesReviewController`, `DesignReviewRoundResponse.Design.roundState`,
 * `PrintOption.printLayout` / `overLimitPolicy`). Không import gì từ phần còn lại của `src/`.
 */

import type { DesignRoundState } from "./labels-design";

/** Kiểu vùng in (`printLayout` / `layout`). */
export const PRINT_LAYOUT_LABELS: Readonly<Record<string, string>> = {
  ONE_SIDE: "Một mặt",
  TWO_SIDES: "Hai mặt",
  FULL_WRAP: "Quấn quanh thân",
};

/**
 * Thông tin in trên dòng báo giá / đơn / đơn sản xuất / SKU khách (FE-02 §B9 `LinePrint`, `CustomerSkuPrint`). Chỉ để
 * đọc: "Dưới tối thiểu" là cảnh báo, không chặn nút, không đổi giá.
 */
export const LINE_PRINT_LABELS = {
  text: (method: string, layout: string, colours: number, plates: number) =>
    `${method} · ${layout} · ${colours} màu (${plates} bản)`,
  leadTime: (days: number) => `khoảng ${days} ngày làm việc`,
  belowMinimum: "Dưới tối thiểu",
  minimum: (pieces: string) => `Tối thiểu ${pieces} cái`,
} as const;

/** Chính sách vượt màu của cách in (`overLimitPolicy`). */
export const OVER_LIMIT_POLICY_LABELS: Readonly<Record<string, string>> = {
  BLOCK: "Chặn",
  REVIEW: "Cần soát",
};

/** Vị trí của một bản trong lượt (`roundState`) — nhìn từ phía Sale. */
export const DESIGN_ROUND_STATE_LABELS: Readonly<Record<DesignRoundState, string>> = {
  SALES_REVIEW: "Chờ Sale xem",
  PENDING_REVIEW: "Đã chuyển duyệt kỹ thuật",
  APPROVED: "Đã duyệt",
  RETURNED: "Đã trả lại",
  WITHDRAWN: "Khách đã rút",
};

/** Khoá `lib/status-map` cho chấm của `roundState`. */
export const DESIGN_ROUND_STATE_TONE_KEY: Readonly<Record<DesignRoundState, string>> = {
  SALES_REVIEW: "PENDING_APPROVAL",
  PENDING_REVIEW: "IN_PROGRESS",
  APPROVED: "APPROVED",
  RETURNED: "DRAFT",
  WITHDRAWN: "DRAFT",
};

/** Lý do một bản không chuyển được (`outcomes[].errorCode` của `POST …/forwardings`). */
export const DESIGN_FORWARD_ERROR_LABELS: Readonly<Record<string, string>> = {
  DESIGN_FILES_OUTDATED: "File đã cũ so với tài liệu hoặc luật in. Trả lại để khách xuất lại file.",
  CONFLICT: "Bản đã đổi hoặc cách in không còn áp dụng. Tải lại rồi xem lại.",
  DESIGN_NOT_IN_SALES_REVIEW: "Không còn chờ Sale (khách vừa rút hoặc đã được xử lý).",
};

/** Chữ của hàng đợi Sale (`/admin/design-sales-reviews`). */
export const DESIGN_SALES_REVIEW_LABELS = {
  navLabel: "Thiết kế chờ Sale xem",
  listTitle: "Thiết kế chờ Sale xem",
  emptyTitle: "Không có lượt chờ",
  emptyDescription: "Bản khách gửi duyệt hiện ở đây.",
  search: "Tìm trong trang theo dự án hoặc khách hàng",
  notFoundTitle: "Không tìm thấy lượt",
  notFoundDescription: "Lượt không tồn tại hoặc không thuộc khách bạn phụ trách.",
  backToList: "Về hàng đợi Sale",
  forward: "Chuyển duyệt",
  forwardAll: "Chuyển tất cả",
  viewDesign: "Xem chi tiết",
  forwarding: "Đang chuyển duyệt…",
  forwarded: (n: number) => `Đã chuyển ${n} thiết kế sang duyệt kỹ thuật`,
  failedTitle: (n: number) => `${n} thiết kế không chuyển được`,
  failedSeeTable: "Xem lý do từng thiết kế ở bảng “Kết quả chuyển duyệt”.",
  slowOutcome: "Đang xử lý lâu. Đã tải lại lượt, xem kết quả trên từng thiết kế.",
  resultTitle: "Kết quả chuyển duyệt",
  resultDescription: "Bản không chuyển được vẫn chờ Sale; bản khác vẫn được chuyển.",
  resultForwarded: "Đã chuyển",
  resultNotForwarded: "Không chuyển được",
  resultSkipped: "Bỏ qua, không còn chờ Sale",
  notForwardedFallback: "Không chuyển được thiết kế này.",
  batchRest: (max: number, rest: number) =>
    `Mỗi lần chuyển tối đa ${max} thiết kế. Còn ${rest} thiết kế nữa, bấm “Chuyển tất cả” lần nữa.`,
  colPrint: "Cách in",
  colColours: "Số màu",
  colPolicy: "Vượt màu",
  colFlags: "Cần soát",
  colState: "Trạng thái trong lượt",
  noPrint: "Chưa chọn cách in",
  imageRights: "Khách đã cam kết có quyền dùng hình ảnh",
  /** The version of the wording they agreed to: only for whoever looks that wording up, so it stays in the tooltip. */
  imageRightsTerms: (code: string) => `Bản cam kết ${code}`,
  sentAt: "Khách gửi",
  /** How far the round is, one part per outcome that has any ("2 chờ xem · 1 đã chuyển"). */
  progress: {
    waiting: (n: number) => `${n} chờ xem`,
    forwarded: (n: number) => `${n} đã chuyển`,
    returned: (n: number) => `${n} đã trả lại`,
    withdrawn: (n: number) => `${n} khách đã rút`,
  },
} as const;

/**
 * Mã lỗi người xem chọn khi trả lại (`issues[].rule`, dạng `[A-Z][A-Z0-9_]{1,39}`) — lấy từ bảng mã phát hiện FE-02 §A5
 * (phần người xem hay gặp) + `OTHER`.
 */
export const DESIGN_ISSUE_RULES = [
  "OUTSIDE_PRINT_AREA",
  "ON_SEAM",
  "CROSSES_SAFE_AREA",
  "COLOR_COUNT_EXCEEDED",
  "COLOR_COUNT_UNCERTAIN",
  "INK_NOT_ALLOWED",
  "WHITE_NOT_AVAILABLE",
  "WHITE_AREAS_BARE",
  "SPECIAL_INK",
  "TONE_NOT_ALLOWED",
  "TRANSPARENCY_NOT_ALLOWED",
  "DPI_BELOW_MIN",
  "TEXT_TOO_SMALL",
  "TOO_THIN",
  "PRINT_FILE_INVALID",
  "OTHER",
] as const;
export type DesignIssueRule = (typeof DESIGN_ISSUE_RULES)[number];

export const DESIGN_ISSUE_RULE_LABELS: Readonly<Record<string, string>> = {
  OUTSIDE_PRINT_AREA: "Ra ngoài vùng in / khung in",
  ON_SEAM: "Nằm trên khe nối",
  CROSSES_SAFE_AREA: "Vượt lề an toàn, có thể bị xén",
  COLOR_COUNT_EXCEEDED: "Vượt số màu cách in cho",
  COLOR_COUNT_UNCERTAIN: "Số màu của ảnh cần xem lại",
  INK_NOT_ALLOWED: "Mực không in được bằng cách này",
  WHITE_NOT_AVAILABLE: "Không in được mực trắng",
  WHITE_AREAS_BARE: "Ảnh có vùng trắng không được in, lộ màu chất liệu",
  SPECIAL_INK: "Mực đặc biệt cần kiểm",
  TONE_NOT_ALLOWED: "Ảnh chuyển sắc không in được bằng mực đặc",
  TRANSPARENCY_NOT_ALLOWED: "Cần đặt độ đục 100%",
  DPI_BELOW_MIN: "Ảnh không đủ độ phân giải",
  TEXT_TOO_SMALL: "Chữ quá nhỏ",
  TOO_THIN: "Nét quá mảnh",
  PRINT_FILE_INVALID: "File in hỏng hoặc sai số trang",
  OTHER: "Khác",
};

/**
 * Mặt in (`surfaceCode`). BE không cho biết bản thiết kế là của ly, túi hay hộp, nên hai mặt bên dùng chung chữ "hông"
 * cho túi và hộp; mặt nắp và mặt đáy chỉ hộp mới có.
 */
export const DESIGN_SURFACES = ["BODY", "FRONT", "BACK", "LEFT", "RIGHT", "TOP", "BOTTOM"] as const;
export const DESIGN_SURFACE_LABELS: Readonly<Record<string, string>> = {
  BODY: "Thân ly",
  FRONT: "Mặt trước",
  BACK: "Mặt sau",
  LEFT: "Hông trái",
  RIGHT: "Hông phải",
  TOP: "Mặt nắp",
  BOTTOM: "Mặt đáy",
};

/** Giới hạn của `ReturnRequest` (BE `DesignReviewController.IssueRequest`, FE-02 §B6). */
export const DESIGN_RETURN_LIMITS = { issuesMax: 50, issueNoteMax: 500 } as const;

/** Chữ của hộp "Trả lại" dùng chung Sale + Điều phối (FE-01 luật 2, 9). */
export const DESIGN_RETURN_LABELS = {
  salesTitle: "Sale trả lại thiết kế cho khách",
  issuesTitle: "Lỗi cần sửa (tuỳ chọn)",
  issuesHint: "Khách thấy từng lỗi kèm mặt in để sửa đúng chỗ.",
  addIssue: "Thêm lỗi",
  removeIssue: (n: number) => `Bỏ lỗi ${n}`,
  rule: "Loại lỗi",
  surface: "Mặt in",
  surfaceAny: "Toàn bản",
  issueNote: "Ghi chú cho lỗi này",
  issuesFull: (max: number) => `Tối đa ${max} lỗi mỗi lần trả lại.`,
  suggestion: "Cách in đề xuất (tuỳ chọn)",
  suggestionNone: "Không đề xuất",
  suggestionHint:
    "Chỉ đề xuất. Khách tự quyết đổi cách in, Sale và Điều phối không đổi thay khách.",
  suggestionLoading: "Đang tải các cách in của mẫu…",
  suggestionUnavailable: "Không đọc được các cách in của mẫu. Vẫn trả lại được, không kèm đề xuất.",
  returned: "Đã trả lại thiết kế cho khách",
  notInSalesReview: "Khách vừa rút hoặc bản đã được xử lý. Đã tải lại lượt.",
} as const;

/** Cờ "Cần soát" chỉ có ở kiểm tra phía server (FE-02 §A5) — thêm vào nhãn lỗi khi hiện cờ cho người duyệt. */
export const DESIGN_REVIEW_FLAG_LABELS: Readonly<Record<string, string>> = {
  ...DESIGN_ISSUE_RULE_LABELS,
  IMAGES_NOT_ANALYSED: "Có ảnh server chưa đọc được",
};

/** Khối "Thông tin in" và các ô xác nhận khi duyệt kỹ thuật (FE-02 §B8, FE-01 luật 21). */
/** Kiểu ảnh máy đo (`measuredTone`, BE `ImageTone`). */
export const MEASURED_TONE_LABELS: Readonly<Record<string, string>> = {
  FLAT: "màu phẳng",
  CONTINUOUS: "ảnh chụp / chuyển màu",
  UNSURE: "chưa rõ phẳng hay chuyển màu",
};

export const DESIGN_PRINT_INFO_LABELS = {
  title: "Thông tin in",
  method: "Cách in",
  colours: "Số màu của thiết kế",
  /** Số màu BE đếm lúc gửi (`countedColours`: bảng mực của thiết kế + màu đọc trong ảnh) và giới hạn của cách in. */
  coloursValue: (counted: number | null, max: number | null) =>
    `${counted ?? "—"} màu` + (max === null ? "" : ` · cách in cho tối đa ${max}`),
  measuredFact: "Hệ thống đo từ ảnh",
  measuredValue: (estimate: number) => `khoảng ${estimate} màu`,
  policy: "Khi vượt số màu",
  flags: "Cần soát",
  flagsNone: "Không có",
  /** Cờ `WHITE_AREAS_BARE` với `allWhite`: cách in không có mực trắng mà ảnh chỉ có màu trắng. */
  flagAllWhite: "Ảnh chỉ có màu trắng, in ra sẽ không thấy gì",
  confirmed: "Đã xác nhận khi duyệt",
  confirmedText: (method: string, layout: string, colours: number, plates: number) =>
    `${method} · ${layout} · ${colours} màu (${plates} bản)`,
  overLimitReason: "Lý do duyệt vượt màu",
  /** Dạng file in của thân ly loe (BE `artworkForm`) — xưởng cần biết để chế bản đúng. */
  artworkForm: "Dạng file in thân ly",
  artworkFormValue: {
    RECT_MEDIAN: "Chữ nhật theo đường giữa thân ly, xưởng tự bẻ cong theo thân ly khi chế bản",
    FLAT_DEVELOPED: "Hình quạt trải phẳng, in trên tờ phẳng rồi cuốn thành ly",
  } as Readonly<Record<string, string>>,
  noPrint: "Bản này chưa chọn cách in.",
  colourCount: "Số màu",
  colourCountHint: (counted: number, estimate: number | null = null) =>
    estimate === null
      ? `Trống = ${counted} (máy đếm). Không nhỏ hơn số máy đếm.`
      : `Trống = ${estimate} (hệ thống đo từ ảnh). Không nhỏ hơn ${counted} (số màu của thiết kế).`,
  /** Cột "Số màu" của hàng đợi: số hệ thống đo từ ảnh, khi lớn hơn số đã đếm (lượt gửi trước 2026-12-24). */
  estimateSuffix: (estimate: number) => ` · đo ~${estimate}`,
  /** Dòng số đo dưới một cờ màu: hệ thống đo ảnh ra gì, so với số màu khách chọn cho ảnh đó. */
  measured: (tone: string | null, measured: number | null, declared: number | null) =>
    [
      tone && `Hệ thống đo ảnh: ${tone}`,
      measured !== null && `${measured} màu`,
      declared !== null && `khách chọn ${declared} màu cho ảnh này`,
    ]
      .filter(Boolean)
      .join(" · "),
  measuredColours: "Màu đo được từ ảnh",
  continuousHint: "Ảnh chuyển màu: cách in chỉ in mực đặc không in được ảnh này. Xem lại cách in.",
  plateCount: "Số bản in",
  plateCountHint: "Trống = tự tính theo số màu và bản trắng / lót trắng.",
  reason: "Lý do duyệt vượt giới hạn màu",
  colourRange: (counted: number) => `Từ ${counted} (máy đếm) đến 12 màu`,
  plateRange: (min: number, max: number) => `Từ ${min} đến ${max} bản`,
  reasonRequired: "Nhập lý do duyệt khi số màu vượt giới hạn của cách in",
  reasonTooLong: (max: number) => `Tối đa ${max} ký tự`,
  blocked: (colours: number, max: number) =>
    `${colours} màu, cách in chỉ cho tối đa ${max}: trả lại để khách giảm màu.`,
  colourExceeded: "Vượt số màu cách in cho phép: trả lại để khách giảm màu.",
} as const;

/** Giới hạn xác nhận khi duyệt (BE `DecisionRequest`, `DesignSnapshotPrint.confirmed`). */
export const DESIGN_APPROVE_LIMITS = { coloursMax: 12, platesMax: 14, reasonMax: 500 } as const;

/** Giai đoạn trong tổng hợp in (`stage`, khoá của `byStage`, FE-02 §2). */
export const PRINT_SUMMARY_STAGE_LABELS: Readonly<Record<string, string>> = {
  WITH_CUSTOMER: "Ở khách",
  WAITING_FOR_SALES: "Chờ Sale",
  WAITING_FOR_REVIEW: "Chờ duyệt kỹ thuật",
  APPROVED: "Đã duyệt",
};

/** Khối "Tổng hợp in theo dự án" trên chi tiết vòng duyệt (FE-02 §B8 `print-summary`, FE-01 §3.2 bước 9). */
export const PRINT_SUMMARY_LABELS = {
  title: "Tổng hợp in theo dự án",
  /** Chỉ nói những bản còn ở bước trước; không còn bản nào thì Điều phối đã nhận đủ. */
  description: (withCustomer: number, waitingForSales: number) => {
    const before = [
      withCustomer > 0 && `${withCustomer} bản ở khách`,
      waitingForSales > 0 && `${waitingForSales} bản chờ Sale`,
    ].filter(Boolean);
    return before.length > 0
      ? `Còn ${before.join(", ")}, chưa tới lượt Điều phối.`
      : "Mọi bản của dự án đã tới bước Điều phối.";
  },
  byMethod: "Theo cách in",
  designs: "Bản chờ duyệt và đã duyệt",
  colMethod: "Cách in",
  colDesigns: "Số bản",
  colWaiting: "Chờ duyệt",
  colApproved: "Đã duyệt",
  colFlags: "Cần soát",
  colSources: "Tệp nguồn",
  colDesign: "Thiết kế",
  colStage: "Giai đoạn",
  colColours: "Số màu",
  colPlates: "Số bản in",
  colFiles: "File",
  noMethod: "Chưa chọn cách in",
  coloursText: (machine: number | null, confirmed: number | null) =>
    confirmed != null ? `${confirmed} (máy đếm ${machine ?? "—"})` : `${machine ?? "—"}`,
  empty: "Dự án chưa có bản nào tới bước duyệt kỹ thuật.",
  unavailable: "Không đọc được tổng hợp in của dự án.",
} as const;
