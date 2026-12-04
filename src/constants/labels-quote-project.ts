/**
 * Báo giá theo dự án thiết kế (flow audit 2026-12-03 §2, §3.3, §5.1, §5.2; BE `QuoteRequests.Create/Edit.projectId`,
 * `QuoteResponse.projectId/noProject/revisionCause/revisionNote`, `POST /quotes/{id}/withdrawal`,
 * `DesignProjectQuoteRequestResponse.deliveryAddressId/deliveryAddressLabel/lines[].alreadyOn`). Câu lỗi lấy nguyên văn
 * `messages_vi.properties` của BE — chỉ là dự phòng khi BE không kèm câu tiếng Việt.
 */

import type { QuoteAlreadyOnPlace, QuoteRevisionCause } from "./statuses";

/** Tham số URL / BE của lọc dự án trên danh sách báo giá (`GET /quotes?projectId=&legacy=true`). */
export const QUOTE_PROJECT_PARAMS = { projectId: "projectId", legacy: "legacy" } as const;

export const QUOTE_PROJECT_LABELS = {
  field: "Dự án thiết kế",
  placeholder: "Chọn dự án của khách",
  search: "Tìm dự án",
  skuCount: (count: number) => `${count} SKU đã duyệt`,
  groupLabel: "Dự án của khách",
  needCustomer: "Chọn khách hàng trước",
  loading: "Đang tải dự án…",
  loadFailed: "Không tải được danh sách dự án.",
  retry: "Thử lại",
  none: "Khách chưa có dự án nào có yêu cầu hoặc báo giá.",
  required: "Chọn dự án thiết kế cho báo giá",
  fixedHint: "Dự án của báo giá đã cố định, không đổi được.",
  legacyHint:
    "Báo giá cũ chưa có dự án: có thể gắn một dự án cho bản nháp này (gắn rồi không đổi được).",
  scopeHint: "Chỉ SKU thuộc bản thiết kế của dự án này được đưa vào báo giá.",
  scopeUnknown: "Chưa xác định được SKU nào thuộc dự án này — hệ thống sẽ kiểm khi lưu báo giá.",
  /** Nhãn của báo giá lập trước khi báo giá có dự án (BE `noProject`). */
  legacy: "Báo giá cũ (không dự án)",
  column: "Dự án",
  filterTitle: "Dự án",
  filterAll: "Tất cả",
  filterSearch: "Tìm dự án…",
  filterLegacy: "Chỉ báo giá cũ (không dự án)",
  filterNeedCustomer: "Chọn khách hàng để lọc theo dự án",
  unknownProject: "Dự án đã chọn",
  linesCleared: "Đã bỏ SKU không thuộc dự án vừa chọn ở các dòng hàng.",
} as const;

export const QUOTE_WITHDRAWAL_LABELS = {
  action: "Thu hồi để sửa",
  title: "Thu hồi báo giá đã gửi?",
  description:
    "Báo giá trở về nháp (bản mới) để Sale sửa. Khách vẫn xem được bản đã gửi nhưng không chấp nhận hay yêu cầu sửa được cho tới khi nhận bản mới. Khách đọc được lý do bạn ghi.",
  reasonLabel: "Lý do thu hồi",
  confirm: "Thu hồi báo giá",
  success: "Đã thu hồi báo giá về nháp.",
  reasonMax: 500,
} as const;

export const QUOTE_REVISION_LABELS = {
  causes: {
    CUSTOMER_CHANGES: "Khách yêu cầu sửa",
    SALES_WITHDRAWN: "Sale thu hồi để sửa",
  } satisfies Record<QuoteRevisionCause, string>,
  withdrawnTitle: (revision: number) => `Sale đã thu hồi báo giá để sửa (bản ${revision}):`,
  noNote: "Không ghi lý do.",
  revisingNote: "Khách đang xem bản đã gửi và chờ bản mới.",
} as const;

export const QUOTE_REQUEST_ADDRESS_LABELS = {
  address: "Địa chỉ giao",
  noAddress: "Chưa chọn địa chỉ (theo địa chỉ giao mặc định)",
  quoteStartsHere: "Báo giá lập từ yêu cầu này sẽ giao tới địa chỉ trên.",
  alreadyOn: "Đã có ở",
  places: {
    REQUEST: "Yêu cầu báo giá khác",
    QUOTE: "Báo giá đang làm",
    SUPPLEMENT: "Đơn chưa ký (báo giá bổ sung)",
    SIGNED_CONTRACT: "Hợp đồng đã ký (đặt lại)",
  } satisfies Record<QuoteAlreadyOnPlace, string>,
  number: (value: string | null) => value ?? "chưa có số",
  cartons: (count: number) => `${count.toLocaleString("vi-VN")} thùng`,
  duplicateHint:
    "Mỗi dự án chỉ có một yêu cầu mở cho mỗi địa chỉ giao; cùng thiết kế ở địa chỉ khác là một yêu cầu riêng.",
  projectFilter: "Dự án",
  projectRequests: "Xem mọi yêu cầu của dự án này",
} as const;

/** Dự phòng theo mã (BE `messages_vi.properties`, flow audit 2026-12-03). */
export const QUOTE_PROJECT_ERROR_MESSAGES: Readonly<Record<string, string>> = {
  QUOTE_PROJECT_REQUIRED: "Báo giá phải thuộc một dự án thiết kế",
  QUOTE_LINE_OUTSIDE_PROJECT: "Các SKU này không thuộc bản thiết kế của dự án trong báo giá",
  QUOTE_PROJECT_FIXED: "Không đổi được dự án của báo giá",
  QUOTE_BEING_REVISED: "Sale đang sửa báo giá này, vui lòng chờ bản mới",
  QUOTE_REQUEST_ADDRESS_INVALID: "Hãy chọn một địa chỉ giao hàng trong sổ địa chỉ của khách",
};

/** BE 409 `DESIGN_ON_LIVE_QUOTE` (flow audit 2026-12-03 §2.4): thiết kế đang ở báo giá chưa xong thì không chuyển dự án. */
export const DESIGN_MOVE_ERROR_MESSAGES: Readonly<Record<string, string>> = {
  DESIGN_ON_LIVE_QUOTE: "Bản thiết kế đang nằm trong một báo giá chưa xong, chưa chuyển dự án được",
};
