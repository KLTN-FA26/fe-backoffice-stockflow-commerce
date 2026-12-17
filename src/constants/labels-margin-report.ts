/**
 * Báo cáo biên (BE `MarginReportController`, THIET-KE k.7) — chữ của màn. File riêng của gói (quy ước P0: `labels-<feature>.ts`,
 * import theo đường dẫn, không thêm vào `constants/index.ts`).
 */

import type { MarginReportBasis } from "./quote-costing";

/**
 * Not in P0's shared constants yet (asked of the coordinator): the BE `QuoteMargins.RowKind` values and the page's
 * storage key. Move them to `quote-costing.ts` / `storage-keys.ts` when P0 adds them.
 */
export const MARGIN_REPORT_ROW_KINDS = ["STANDARD", "SUPPLEMENT", "PLATE"] as const;
export type MarginReportRowKind = (typeof MARGIN_REPORT_ROW_KINDS)[number];
/** Rows per page of the report (`usePagedList`). */
export const MARGIN_REPORT_STORAGE_KEY = "stockflow:admin:reports:margins:config";

export const MARGIN_REPORT_LABELS = {
  pageTitle: "Báo cáo biên",
  noun: "dòng",
  retry: "Thử lại",
  none: "—",
  notFoundTitle: "Không tìm thấy báo cáo",
  notFoundDescription: "Trang báo cáo biên không còn ở địa chỉ này.",
  forbiddenDescription: "Bạn không có quyền xem báo cáo biên.",
  noReadDescription: "Bạn không có quyền xem báo cáo biên.",
  emptyTitle: "Chưa có số liệu",
  emptyDescription: "Kỳ này chưa có dòng nào.",
  basis: {
    label: "Theo",
    QUOTES: "Báo giá đã gửi",
    ORDERS: "Đơn đã chốt",
  } satisfies Record<MarginReportBasis | "label", string>,
  filters: {
    from: "Từ",
    to: "Đến",
    sales: "Sale",
    salesAll: "Tất cả Sale",
    type: "Loại in",
    typeAll: "Tất cả loại",
    zone: "Vùng giá",
    zoneAll: "Tất cả vùng",
    belowCostOnly: "Dưới giá vốn",
    customerChip: "Khách",
    clear: "Bỏ lọc",
  },
  range: {
    invalid: "Ngày không hợp lệ.",
    reversed: "Ngày bắt đầu sau ngày kết thúc.",
    tooLong: (days: number) => `Kỳ tối đa ${days} ngày.`,
  },
  summary: {
    revenue: "Doanh thu",
    cost: "Giá vốn",
    margin: "Biên",
    marginOnCost: "% trên vốn",
    rows: "Số dòng",
    lines: (n: string) => `${n} dòng hàng`,
    onCost: "trên vốn",
    plateCost: "Khuôn công ty chịu",
    byZone: "Theo vùng giá",
    bySales: "Theo Sale",
    byType: "Theo loại in",
    breaks: (n: string) => `${n} mức giá`,
    group: "Nhóm",
    noSales: "Chưa gán Sale",
    noType: "Chưa có loại",
    empty: "Không có số liệu",
    loadError: "Không tải được số tổng.",
  },
  columns: {
    quote: "Báo giá",
    order: "Đơn",
    kind: "Loại",
    sentAt: "Ngày gửi",
    convertedAt: "Ngày chốt",
    customer: "Khách",
    sales: "Sale",
    revenue: "Doanh thu",
    cost: "Giá vốn",
    margin: "Biên",
    marginOnCost: "% trên vốn",
    zone: "Vùng giá",
  },
  kinds: {
    STANDARD: "Báo giá",
    SUPPLEMENT: "Bổ sung",
    PLATE: "Khuôn",
  } satisfies Record<MarginReportRowKind, string>,
  belowCostTag: "Dưới giá vốn",
  drawer: {
    title: (code: string) => `Biên ${code}`,
    lines: "Dòng hàng",
    noLines: "Không có dòng hàng.",
    plateCost: "Chi phí khuôn công ty chịu",
    sku: "SKU",
    cartons: "Thùng",
    unitPrice: "Giá / cái",
    unitCost: "Vốn / cái",
    reversal: "Thu lại",
    tiers: "Mức giá đã gửi",
    fromCartons: (n: string) => `Từ ${n} thùng`,
    applied: "Đang áp",
    floor: "Sàn",
    suggested: "Đề xuất",
    approvedBy: (name: string, at: string) => `${name} duyệt ${at}`,
    reviews: "Duyệt giá",
    reviewLine: (name: string, at: string) => `${name} · ${at}`,
    outcomes: {
      APPROVED: "Đã duyệt",
      REJECTED: "Từ chối",
      WITHDRAWN: "Rút lại",
      PENDING: "Chờ duyệt",
    },
  },
  export: {
    action: "Xuất Excel",
    exporting: "Đang xuất…",
    failed: "Không xuất được file.",
    fallbackName: {
      QUOTES: "bao-cao-bien-bao-gia.xlsx",
      ORDERS: "bao-cao-bien-don.xlsx",
    } satisfies Record<MarginReportBasis, string>,
  },
} as const;
