/**
 * Báo cáo "Lãi / lỗ vận chuyển" (VC-15, quyết định chủ dự án 04/12/2026): mỗi đơn trong kỳ — phí vận chuyển thu khách so
 * với chi phí xe / ngân sách xe lúc gửi báo giá — và tổng của bộ lọc. Chỉ `reporting-freight-pnl` (QLKD, Kế toán, Admin).
 */

import { QUOTE_SHIPPING_BUDGET_LABELS } from "./labels-quote-shipping";

/** BE `GET /reports/freight-pnl?from&to&customerId&page&size` (axios base URL đã có `/api/v1`). */
export const FREIGHT_PNL_API = "/reports/freight-pnl";

/** Kỳ của báo cáo theo tháng: dài nhất 12 tháng (BE 400 `refusal.report.freightPnl.period`). */
export const FREIGHT_PNL_LIMITS = { maxMonths: 12 } as const;

export const FREIGHT_PNL_LABELS = {
  pageTitle: "Báo cáo lãi / lỗ vận chuyển",
  internal: "Nội bộ — chỉ Quản lý kinh doanh, Kế toán và Quản trị hệ thống xem được.",
  /** BE: an order belongs to the month its first contract was signed. */
  periodBasis:
    "Kỳ tính theo tháng ký hợp đồng: mỗi đơn thuộc tháng hợp đồng đầu tiên của đơn được ký.",
  periodRefused: "Kỳ báo cáo phải từ một tháng đến cùng tháng hoặc tháng sau đó, tối đa 12 tháng.",
  customerNotFound: "Không tìm thấy khách hàng đang lọc — bỏ lọc khách rồi xem lại.",
  noun: "đơn",
  filters: {
    fromMonth: "Từ tháng",
    toMonth: "Đến tháng",
    customerChip: "Khách",
    clear: "Bỏ lọc",
  },
  range: {
    invalid: "Tháng không hợp lệ.",
    reversed: "Tháng bắt đầu sau tháng kết thúc.",
    tooLong: "Kỳ báo cáo dài hơn 12 tháng — chọn kỳ ngắn hơn.",
  },
  /**
   * BE `OrderFreightMarginResponse`: `vehicleCost` là giá xe ước tính lúc gửi báo giá (chưa phải giá xe đã đặt thật),
   * `vehicleBudget` = ước tính đó + % dự phòng, `margin` = thu khách − ngân sách xe. Vì vậy "lãi / lỗ" của BE là chênh lệch
   * so với ngân sách, không phải lãi thực; "thu − chi xe ước tính" FE tự trừ từ hai số BE trả.
   */
  tiles: {
    title: "Tổng của kỳ đang lọc",
    charged: "Thu khách",
    vehicleCost: "Chi phí xe ước tính",
    chargedLessCost: "Thu − chi phí xe ước tính",
    chargedLessCostNote: "Chưa có chi phí xe thực đã trả bên vận chuyển",
    margin: "Chênh lệch so với ngân sách xe",
    marginPercent: "% chênh lệch so với ngân sách",
    orders: (count: string) => `${count} đơn trong kỳ`,
    vehicleBudget: (money: string) => `Ngân sách xe (gồm dự phòng) ${money}`,
    vehicleCostNote: "Giá xe ước tính lúc gửi báo giá",
    marginBase: "Thu khách − ngân sách xe (ước tính + dự phòng)",
  },
  columns: {
    order: "Đơn",
    contractSignedOn: "Ngày ký hợp đồng",
    customer: "Khách",
    charged: "Thu khách",
    vehicleCost: "Chi phí xe ước tính",
    chargedLessCost: "Thu − chi phí xe ước tính",
    vehicleBudget: "Ngân sách xe (gồm dự phòng)",
    margin: "Chênh lệch so với ngân sách",
    marginPercent: "% so với ngân sách",
  },
  /** Chưa có số liệu chi phí xe thực (giá đặt xe khi xuất kho) trong phản hồi BE — nói thẳng thay vì gọi số ước tính là "thực". */
  actualCostMissing:
    "Chi phí xe ở đây là giá ước tính lúc gửi báo giá; hệ thống chưa trả chi phí xe thực đã đặt khi xuất kho nên chưa tính được lãi / lỗ thực.",
  loss: "Vượt ngân sách",
  revision: (revision: number) => `báo giá bản ${revision}`,
  notPriced: (reason: string) => `Chưa ra giá: ${reason}`,
  noBudget: "Gửi báo giá khi chưa có ngân sách xe",
  notPricedReasons: QUOTE_SHIPPING_BUDGET_LABELS.notPriced.reason,
  explainTitle: "Vì sao có đơn “chưa ra giá”?",
  explainIntro:
    "Chênh lệch chỉ tính được khi ngân sách xe đã ra giá lúc gửi báo giá. Đơn chưa ra giá vẫn có trong danh sách nhưng không cộng vào % chênh lệch. Các lý do:",
  sortNote:
    "Mặc định xếp theo chênh lệch so với ngân sách thấp nhất trước; bấm tiêu đề cột để xếp khác. Ô trống luôn ở cuối.",
  emptyTitle: "Chưa có đơn nào trong kỳ",
  emptyDescription:
    "Kỳ này chưa có đơn nào có phí vận chuyển để so với chi phí xe. Chọn kỳ khác hoặc bỏ lọc khách.",
  notFoundTitle: "Không tìm thấy báo cáo",
  notFoundDescription: "Đường dẫn báo cáo không còn đúng.",
  forbiddenDescription: "Bạn không có quyền xem lãi / lỗ vận chuyển.",
  noReadDescription: "Bạn không có quyền xem lãi / lỗ vận chuyển.",
  retry: "Thử lại",
} as const;
