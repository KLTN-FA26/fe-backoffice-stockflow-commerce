/**
 * The line price check chip of the quote form (`POST /quotes/price-check`, ADR-0021): Sales read the floor and the
 * suggested price of the line's band, never a cost or a markup (BR-Q10). Verdict names: `PRICE_CHECK_VERDICT_LABELS`.
 */
export const PRICE_CHECK_LABELS = {
  carton: "thùng",
  floor: "Giá sàn",
  suggested: "Giá đề xuất",
  costValidUntil: "Giá vốn đến",
  checking: "Đang kiểm giá…",
  failed: "Không kiểm được giá",
  retry: "Thử lại",
} as const;
