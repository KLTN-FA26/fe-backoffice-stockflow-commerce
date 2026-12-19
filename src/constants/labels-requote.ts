/**
 * Screen copy of "Báo giá lại" (B3.1; BR-Q23): since 18/12 it opens a pricing request prefilled from the quote or the
 * order (HOP-DONG-API §2.4). Import by path.
 */

export const REQUOTE_LABELS = {
  action: "Báo giá lại",
  sourceOrder: "đơn hàng",
  sourceQuote: "báo giá",
  /** Header fact of the new draft (`requotedFrom`). */
  fact: "Báo giá lại từ",
} as const;
