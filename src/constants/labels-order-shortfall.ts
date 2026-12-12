/**
 * Thẻ "Giao thiếu N thùng" (P7, docs 17 §4.16 bước 68–73, §5.8; GT-11 … GT-14, GT-18 … GT-20, GT-27, GT-28) và "huỷ bớt"
 * (TT-9). Enum lấy nguyên văn từ hợp đồng API P7 (`ShortfallCardResponse`). Khác thẻ "Đơn thiếu N thùng" (§4.14, trước
 * bàn giao).
 */

/** docs 17 §5.8. */
export const SHORTFALL_CARD_STATUSES = [
  "SENT",
  "ANSWERED",
  "EXECUTED",
  "SUPERSEDED",
  "EXPIRED",
] as const;

/** Ba hướng (docs 17 §4.16 bước 71, GT-20: luôn có "giao bù riêng"). */
export const SHORTFALL_CHOICES = ["MAKE_UP_WITH_NEXT_BATCH", "MAKE_UP_SEPARATE", "REDUCE"] as const;

/** Ai / điều gì đặt hướng: khách chọn, thiếu ≤ ngưỡng (bớt chọn sẵn), quá hạn (bớt chọn sẵn), Sale. */
export const SHORTFALL_CHOICE_SOURCES = [
  "CUSTOMER",
  "UNDER_THRESHOLD",
  "EXPIRED",
  "SALES",
] as const;

/** Lý do thiếu theo thùng (docs 09 BR-52, BR-53) — đọc dễ dãi, mã lạ hiện nguyên văn đã đổi chữ. */
export const SHORTFALL_REASON_LABELS: Readonly<Record<string, string>> = {
  WET: "Bị từ chối — ướt",
  TORN: "Bị từ chối — rách",
  CRUSHED: "Bị từ chối — móp / bẹp",
  WRONG_ITEM: "Bị từ chối — sai hàng",
  MISSING: "Thiếu",
};

export const SHORTFALL_LIMITS = {
  reversalReasonMax: 1000,
  /** Danh sách việc chờ thực hiện — BE không phân trang. */
  listLimit: 200,
} as const;

/** Trạng thái thẻ → chuỗi status sẵn có của `StatusDot` (chỉ lấy tone). */
export const SHORTFALL_STATUS_TONE = {
  SENT: "Pending",
  ANSWERED: "On Hold",
  EXECUTED: "Delivered",
  SUPERSEDED: "Cancelled",
  EXPIRED: "Cancelled",
  UNKNOWN: "UNKNOWN",
} as const;

export const SHORTFALL_LABELS = {
  title: (missing: number) => `Giao thiếu ${missing} thùng`,
  section: {
    title: "Thẻ giao thiếu",
    loading: "Đang tải thẻ giao thiếu…",
    failed: "Không tải được thẻ giao thiếu của đơn.",
  },
  statuses: {
    SENT: "Chờ khách chọn",
    ANSWERED: "Chờ Sale thực hiện",
    EXECUTED: "Đã thực hiện",
    SUPERSEDED: "Đã thay bằng thẻ mới",
    EXPIRED: "Hết hiệu lực",
    UNKNOWN: "Không rõ",
  },
  meta: {
    batch: (seq: number) => `Đợt ${seq}`,
    shipment: (code: string) => `Shipment ${code}`,
    trip: (code: string) => `Chuyến ${code}`,
    deliveredOn: (day: string) => `Giao ngày ${day}`,
    dueOn: (day: string) => `Hạn chọn: hết ngày ${day}`,
  },
  lines: {
    sku: "SKU",
    shipment: "Thùng giao",
    received: "Đã nhận",
    missing: "Thiếu",
    reasons: "Lý do",
  },
  threshold: {
    under: (percent: number, cartons: number) =>
      `Dung sai số lượng ${percent}% (≤ ${cartons} thùng) — trong ngưỡng: bớt theo hợp đồng.`,
    above: (percent: number, cartons: number) =>
      `Dung sai số lượng ${percent}% (≤ ${cartons} thùng) — trên ngưỡng: khách chọn hướng.`,
    legacy:
      "Hợp đồng ký trước 10/12/2026: không áp dung sai làm ngưỡng — khách chọn hướng, quá hạn chỉ nhắc Sale.",
    none: "Hợp đồng không có dung sai số lượng — khách chọn hướng.",
  },
  choices: {
    MAKE_UP_WITH_NEXT_BATCH: (seq: number | null) =>
      seq === null ? "Giao bù kèm đợt sau" : `Giao bù kèm đợt ${seq}`,
    MAKE_UP_SEPARATE: () => "Giao bù riêng",
    REDUCE: () => "Bớt",
  },
  choiceHints: {
    MAKE_UP_WITH_NEXT_BATCH:
      "Shipment giao bù của đợt cũ, release cùng đợt sau. Không phí; phần tiền còn lại đến hạn khi giao bù xong.",
    MAKE_UP_SEPARATE:
      "Shipment giao bù riêng, release ngay khi đủ hàng. Bên bán chịu chi phí; phần tiền còn lại đến hạn khi giao bù xong.",
    REDUCE:
      "Giảm số thùng của dòng đơn và đợt giao đúng số thiếu; giảm tiền phải thu, dư thì khách chọn hoàn hoặc khoản trừ.",
  },
  unavailable: "Không còn làm được",
  sources: {
    CUSTOMER: "Khách chọn",
    UNDER_THRESHOLD: "Trong ngưỡng — bớt chọn sẵn",
    EXPIRED: "Quá hạn — bớt chọn sẵn",
    SALES: "Sale ghi",
  } as Readonly<Record<string, string>>,
  chosen: (choice: string, source: string | null, who: string | null, when: string | null) =>
    [choice, source, who, when].filter(Boolean).join(" · "),
  executed: (who: string | null, when: string) =>
    who ? `Đã thực hiện bởi ${who} lúc ${when}` : `Đã thực hiện lúc ${when}`,
  makeUpShipment: (code: string) => `Shipment giao bù ${code}`,
  /** P7c chưa có: giao bù đã thực hiện nhưng BE chưa tạo shipment giao bù (`makeUpShipmentId` null). */
  makeUpPending: "Đã thực hiện — chờ tạo lô giao bù",
  awaitingCustomer: "Chờ khách chọn trên thẻ chat hoặc trang đơn.",
  execute: {
    button: "Thực hiện",
    title: (choice: string) => `Thực hiện: ${choice}`,
    description: {
      REDUCE:
        "Giảm số thùng của dòng đơn và đợt giao đúng số thiếu; phát sự kiện bớt cho thanh toán. Huỷ bớt được nếu kết quả giao được sửa tăng.",
      MAKE_UP:
        "Tạo shipment giao bù của đợt cũ; Quản lý kho kho xuất được báo để release. Thiếu tồn thì Điều phối sản xuất được báo.",
    },
    confirm: "Thực hiện",
    success: "Đã thực hiện thẻ giao thiếu",
    failedTitle: "Không thực hiện được",
  },
  reversal: {
    button: "Huỷ bớt",
    title: "Huỷ bớt",
    description:
      "Hoàn nguyên phần đã bớt (số thùng dòng đơn, đợt giao, khoản giảm). Chỉ dùng khi kết quả giao được sửa làm tăng số thùng khách nhận.",
    reason: "Lý do huỷ bớt",
    reasonPlaceholder: "VD: Kho sửa kết quả — khách đã nhận đủ 3 thùng",
    reasonRequired: "Nhập lý do huỷ bớt.",
    reasonTooLong: "Lý do tối đa 1000 ký tự.",
    submit: "Huỷ bớt",
    success: "Đã huỷ bớt",
    failedTitle: "Không huỷ bớt được",
  },
  list: {
    title: "Thẻ giao thiếu chờ thực hiện",
    caption: (count: number) => `${count} thẻ`,
    truncated: (limit: number) =>
      `Đang hiện ${limit} thẻ đầu tiên máy chủ trả về. Mở chi tiết đơn để xem thẻ của một đơn.`,
    emptyTitle: "Không có thẻ giao thiếu chờ thực hiện",
    emptyDescription:
      "Thẻ khách đã chọn hướng (hoặc bớt chọn sẵn) sẽ hiện ở đây để Sale thực hiện.",
    columns: {
      card: "Thẻ",
      order: "Đơn hàng",
      shipment: "Shipment",
      missing: "Thiếu",
      choice: "Hướng",
      due: "Hạn chọn",
      status: "Trạng thái",
    },
    rowActions: (card: string) => `Thao tác — ${card}`,
    openOrder: "Mở đơn hàng",
  },
} as const;

/** Mã lỗi thẻ giao thiếu / bớt (hợp đồng API P7 §Lỗi) → câu tiếng Việt. */
export const SHORTFALL_ERROR_MESSAGES = {
  SHORTFALL_CARD_NOT_ACTIONABLE:
    "Thẻ không còn ở bước này hoặc hướng đã chọn không còn làm được (đợt sau vừa release, đơn đã đổi). Dữ liệu đã được tải lại.",
  SHORTFALL_REDUCTION_IN_PLACE:
    "Phần thiếu này đã được bớt — Sale phải huỷ bớt trước khi sửa kết quả giao làm tăng số thùng nhận.",
  SHORTFALL_CARD_NOT_FOUND: "Không tìm thấy thẻ giao thiếu. Dữ liệu đã được tải lại.",
} as const;
