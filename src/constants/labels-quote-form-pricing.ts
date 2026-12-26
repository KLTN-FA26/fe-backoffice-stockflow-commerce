/**
 * Screen text of the quote form's pricing by price band (package P1; BE PR #680, ADR-0021): a blank price, the plate fee
 * facts, the send refused for lines with no cost, and the comparison popover of a line (last price, print of the old SKU). The
 * floor / suggested / check words are `labels-quote-price-check.ts`; enum labels stay in `labels-quote-costing.ts`.
 */

export const QUOTE_FORM_PRICING_LABELS = {
  /** One break of a line from N cartons (lines priced by tiers before F3). */
  fromCartons: (cartons: string) => `Từ ${cartons} thùng`,
  /** A verdict this screen does not know yet: the send decides. */
  unknownVerdict: "Kiểm khi gửi",
  price: {
    noSuggestion: "Chưa có giá đề xuất",
  },
  summary: {
    notReady: (count: number) => `${count} dòng chưa có giá vốn`,
    /** A plate fee the BE cannot decide (`plateFees[].decision` NOT_READY) at the last save. */
    plateNotReady: (count: number) => `${count} phí khuôn còn chờ`,
  },
  plate: {
    floor: (amount: string) => `Sàn ${amount}`,
    blankTakesFloor: "Trống = giá sàn",
    notCharged: "Không thu phí khuôn",
  },
  send: {
    notReadyTitle: "Chưa gửi được: thiếu giá",
    notReadyLine: (lineNo: number, sku: string, cartons: string, reason: string) =>
      `Dòng ${lineNo} · ${sku} · ${cartons} thùng: ${reason}`,
    /** A break of a line with no band (NO_COST / COST_EXPIRED / BELOW_LOWEST_BREAK). */
    blockNotReady: "Còn dòng chưa có giá vốn",
    /** A plate fee that cannot be decided (`plateFees[].decision` NOT_READY), its reason from PLATE_FEE_REASON_LABELS. */
    blockPlateNotReady: (sku: string, reason: string) => `Phí khuôn ${sku}: ${reason}`,
    /** `ready` false with neither named (a reason this screen does not know): the send decides. */
    blockNotReadyOther: "Chưa đủ giá vốn để gửi",
    /** A plate-fee entry of the 409's `details.lines` (no cartons: the fee is per SKU). */
    plateNotReadyLine: (lineNo: number, sku: string, reason: string) =>
      `Dòng ${lineNo} · ${sku} · phí khuôn: ${reason}`,
    openPlateSet: "Mở bộ khuôn",
    /** A making not in the plate price list yet: the price is set there, not on the plate set. */
    openPlatePrices: "Mở bảng giá khuôn",
  },
  /** The header's price fact of a draft that cannot be sent for want of a cost. */
  headerNotReady: "Chưa đủ giá vốn",
  /** The header's price fact while a plate fee the quote needs is not entered (owner 21/12): never "Đạt". */
  headerPlateFeeMissing: "Chưa đủ dữ liệu",
  /** Its tooltip. */
  headerPlateFeeMissingTitle: "Chưa nhập phí khuôn",
  /** Fallbacks by code when the BE sends no Vietnamese sentence (it normally does: messages_vi). */
  errors: {
    QUOTE_PRICING_NOT_READY: "Còn bậc giá hoặc phí khuôn chưa có giá nên chưa gửi được.",
    QUOTE_PLATE_FEE_MISSING: "Chưa nhập phí khuôn, sửa báo giá để nhập.",
    QUOTE_PLATE_FEE_REORDER: "Có SKU không được tính phí khuôn, sửa báo giá để bỏ.",
    QUOTE_NOT_PRICED: "Còn dòng chưa có giá.",
    QUOTE_SUPPLEMENT_PLATES_MADE: "Khuôn đã làm nên đơn giữ phí khuôn.",
    QUOTE_SUPPLEMENT_PLATE_FEE_MOVE:
      "Không SKU nào đơn giữ lại nhận được phí khuôn này đúng thuế suất.",
    CARTON_SPEC_MISSING: "SKU chưa có quy cách thùng.",
  } as Readonly<Record<string, string>>,
  /**
   * The line's comparison popover: the previous quote's price and, apart, the print of the SKU this one revises ("mã cũ",
   * the cost sheet's word for the same SKU). Row labels are `PRINT_DIFFERENCE_LABELS`.
   */
  comparison: {
    open: "So sánh",
    lastPrice: "Giá lần trước",
    print: "So với mã cũ",
    previous: "Mã cũ",
    current: "Mã này",
    changed: "Khác",
    same: "In giống mã cũ",
    plateSets: "Bộ khuôn mã cũ",
    plateCount: (count: number) => `${count} khuôn`,
    perCarton: (price: string) => `${price}/thùng`,
  },
} as const;
