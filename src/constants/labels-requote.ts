/**
 * Screen copy of "Báo giá lại" (BE `POST /quotes/requotes`, B3.1; BR-Q23; THIET-KE k.4). Refusal reasons are
 * `REQUOTE_REFUSAL_LABELS` (`labels-quote-costing.ts`), not repeated here. Import by path.
 */

export const REQUOTE_LABELS = {
  action: "Báo giá lại",
  dialog: {
    title: (source: string) => `Báo giá lại từ ${source}`,
    description: "Lập báo giá nháp mới cho khách, cùng số thùng, theo giá đã chốt lần trước.",
    confirm: "Lập nháp",
  },
  sourceOrder: "đơn hàng",
  sourceQuote: "báo giá",
  /** Header fact of the new draft (`requotedFrom`). */
  fact: "Báo giá lại từ",
  done: (quoteNumber: string) => `Đã lập ${quoteNumber}`,
  replayed: (quoteNumber: string) => `Đã mở lại ${quoteNumber}`,
  costRequests: {
    title: (count: number) => `${count} SKU chờ giá vốn`,
    open: "Xem chờ giá vốn",
  },
  belowFloor: {
    title: (count: number) => `${count} dòng dưới giá sàn`,
  },
  refused: "Không báo giá lại được",
  /** Carton counts already formatted (vi-VN grouping). */
  cartons: (cartons: readonly string[]) => `${cartons.join(", ")} thùng`,
} as const;
