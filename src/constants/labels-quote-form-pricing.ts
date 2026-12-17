/**
 * Screen text of the quote form's pricing by price band (package P1; BE PR #680, ADR-0021): a blank price, the plate fee
 * facts, the send refused for lines with no cost, and the "compared with the previous version" popover of a line. The
 * floor / suggested / check words are `labels-quote-price-check.ts`; enum labels stay in `labels-quote-costing.ts`.
 */

export const QUOTE_FORM_PRICING_LABELS = {
  /** One break of a line from N cartons (lines priced by tiers before F3). */
  fromCartons: (cartons: string) => `Từ ${cartons} thùng`,
  /** A verdict this screen does not know yet: the send decides. */
  unknownVerdict: "Kiểm khi gửi",
  price: {
    /** A blank price: the BE saves the suggested price (QuoteService.suggestedTiers). */
    bySuggestion: (price: string) => `Theo đề xuất ${price}`,
    noSuggestion: "Chưa có giá đề xuất",
  },
  summary: {
    notReady: (count: number) => `${count} dòng chưa có giá vốn`,
  },
  plate: {
    floor: (amount: string) => `Sàn ${amount}`,
    blankTakesFloor: "Trống = giá sàn",
    keepUntil: (day: string) => `Lưu khuôn đến ${day}`,
    notCharged: "Không thu phí khuôn",
  },
  send: {
    notReadyTitle: "Chưa gửi được: thiếu giá",
    notReadyLine: (lineNo: number, sku: string, cartons: string, reason: string) =>
      `Dòng ${lineNo} · ${sku} · ${cartons} thùng: ${reason}`,
    blockNotReady: "Còn dòng chưa có giá vốn",
  },
  /** Fallbacks by code when the BE sends no Vietnamese sentence (it normally does: messages_vi). */
  errors: {
    QUOTE_PRICING_NOT_READY: "Còn bậc giá hoặc phí khuôn chưa có giá vốn — chưa gửi được.",
    QUOTE_PLATE_FEE_MISSING: "Chưa nhập phí khuôn — sửa báo giá để nhập.",
    QUOTE_PLATE_FEE_REORDER: "Có SKU không được tính phí khuôn — sửa báo giá để bỏ.",
    QUOTE_NOT_PRICED: "Còn dòng chưa có giá.",
    QUOTE_SUPPLEMENT_PLATES_MADE: "Khuôn đã làm — đơn giữ phí khuôn.",
    QUOTE_SUPPLEMENT_PLATE_FEE_MOVE:
      "Không SKU nào đơn giữ lại nhận được phí khuôn này đúng thuế suất.",
    CARTON_SPEC_MISSING: "SKU chưa có quy cách thùng.",
  } as Readonly<Record<string, string>>,
  comparison: {
    open: "So với bản trước",
    previous: "Bản trước",
    current: "Bản này",
    method: "Cách in",
    layout: "Bố cục",
    colours: "Số màu",
    plates: "Số khuôn",
    inks: "Màu mực",
    changed: "Khác",
    same: "Giống bản trước",
    plateSets: "Bộ khuôn bản trước",
    plateCount: (count: number) => `${count} khuôn`,
    lastPrice: "Giá báo giá trước",
    perCarton: (price: string) => `${price}/thùng`,
  },
} as const;
