/**
 * Thẻ "Giao thiếu N thùng" (P7, docs 17 §4.16 bước 68–73, §5.8; GT-11 … GT-14, GT-18 … GT-20, GT-27, GT-28, GT-43). Enum
 * lấy nguyên văn từ hợp đồng API P7 / P8 §L1 (`ShortfallCardResponse`). Khác thẻ "Đơn thiếu N thùng" (§4.14, trước bàn
 * giao). GT-43 (14/12/2026): chỉ Sale chọn hướng, chọn là thực hiện luôn, không đổi / huỷ được (bỏ "huỷ bớt" TT-9).
 */

/** docs 17 §5.8. */
export const SHORTFALL_CARD_STATUSES = [
  "SENT",
  "ANSWERED",
  "EXECUTED",
  "SUPERSEDED",
  "EXPIRED",
] as const;

/**
 * Việc của Sale (hợp đồng API P8 §L1, GT-43): SENT = chờ Sale chọn hướng; ANSWERED = bớt chọn sẵn (trong ngưỡng / quá
 * hạn) chờ Sale thực hiện. Hai tab của danh sách "Thẻ giao thiếu chờ Sale".
 */
export const SHORTFALL_WORK_STATUSES = ["SENT", "ANSWERED"] as const;

/** Ba hướng (docs 17 §4.16 bước 71, GT-20: luôn có "giao bù riêng"). */
export const SHORTFALL_CHOICES = ["MAKE_UP_WITH_NEXT_BATCH", "MAKE_UP_SEPARATE", "REDUCE"] as const;

/**
 * Ai / điều gì đặt hướng: thiếu ≤ ngưỡng (bớt chọn sẵn), quá hạn (bớt chọn sẵn), Sale; `CUSTOMER` chỉ còn ở thẻ khách đã
 * chọn trước 14/12/2026 (GT-43 — hiển thị lịch sử).
 */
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
    // GT-43 (hợp đồng API P8 §L1): SENT = chờ Sale chọn hướng và thực hiện
    SENT: "Chờ Sale xử lý",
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
    dueOn: (day: string) => `Hạn Sale chốt hướng: hết ngày ${day}`,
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
      `Dung sai số lượng ${percent}% (≤ ${cartons} thùng) — trên ngưỡng: Sale chọn hướng xử lý.`,
    legacy:
      "Hợp đồng ký trước 10/12/2026: không áp dung sai làm ngưỡng — Sale chọn hướng xử lý, quá hạn chỉ nhắc Sale.",
    none: "Hợp đồng không có dung sai số lượng — Sale chọn hướng xử lý.",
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
      "Giảm số thùng của dòng đơn và đợt giao đúng số thiếu; giảm tiền phải thu, dư thì thành số tiền phải trả khách (hoàn hoặc giữ làm khoản trừ).",
  },
  unavailable: "Không còn làm được",
  sources: {
    CUSTOMER: "Khách chọn (trước 14/12/2026)",
    UNDER_THRESHOLD: "Trong ngưỡng — bớt chọn sẵn",
    EXPIRED: "Quá hạn — bớt chọn sẵn",
    SALES: "Sale chọn",
  } as Readonly<Record<string, string>>,
  chosen: (choice: string, source: string | null, who: string | null, when: string | null) =>
    [choice, source, who, when].filter(Boolean).join(" · "),
  executed: (who: string | null, when: string) =>
    who ? `Đã thực hiện bởi ${who} lúc ${when}` : `Đã thực hiện lúc ${when}`,
  makeUpShipment: (code: string) => `Shipment giao bù ${code}`,
  /** P7c chưa có: giao bù đã thực hiện nhưng BE chưa tạo shipment giao bù (`makeUpShipmentId` null). */
  makeUpPending: "Đã thực hiện — chờ tạo lô giao bù",
  /** P7c: tiến độ giao bù sau khi Sale thực hiện (`makeUpTravelsWithBatchSeq`, `makeUpReleasedAt`). */
  makeUpProgress: {
    waitingWithBatch: (seq: number) =>
      `Chờ kho xuất kho giao bù cùng đợt ${seq} (khi giữ đủ hàng của cả hai).`,
    waitingAlone: "Chờ kho xuất kho giao bù bằng chuyến riêng (khi giữ đủ hàng).",
    released: (at: string) =>
      `Kho đã xuất kho giao bù lúc ${at} — chờ bàn giao cho bên vận chuyển; đơn chưa xuất kho thêm phần nào tới khi bàn giao.`,
  },
  /** P7c (chủ dự án 12/12/2026): chọn kèm đợt sau nhưng không còn đợt nào chưa xuất kho. */
  makeUpSwitched:
    "Đã chọn giao bù kèm đợt sau nhưng không còn đợt nào chưa xuất kho — đã thực hiện thành giao bù riêng.",
  /** GT-43: thẻ SENT chờ Sale chọn hướng (khách chỉ xem thẻ). */
  awaitingSales: "Chờ Sale chọn hướng xử lý — thống nhất với khách trước rồi chọn và thực hiện.",
  execute: {
    /** Thẻ ANSWERED (bớt chọn sẵn): chỉ thực hiện. */
    button: "Thực hiện",
    /** Thẻ SENT: chọn hướng và thực hiện trong một lệnh (GT-43). */
    chooseButton: "Chọn hướng xử lý",
    title: (choice: string) => `Thực hiện: ${choice}`,
    chooseTitle: (missing: number) => `Chọn hướng xử lý — giao thiếu ${missing} thùng`,
    chooseDescription:
      "Chọn một hướng trong các hướng thẻ đưa ra. Bấm “Thực hiện” là ghi hướng và thực hiện ngay trong một lần.",
    choiceLegend: "Hướng xử lý",
    choiceRequired: "Chọn một hướng xử lý.",
    choiceUnavailable: "Hướng này không còn làm được — chọn hướng khác.",
    description: {
      REDUCE:
        "Giảm số thùng của dòng đơn và đợt giao đúng số thiếu; giảm tiền phải thu của đơn (dư thì thành số tiền phải trả khách).",
      MAKE_UP:
        "Tạo shipment giao bù của đợt cũ; Quản lý kho kho xuất được báo để release. Thiếu tồn thì Điều phối sản xuất được báo.",
    },
    /** GT-43: đã thực hiện là cuối cùng. */
    final:
      "Đây là quyết định cuối cùng: sau khi thực hiện không đổi được hướng và không huỷ được (kể cả bớt).",
    agreeFirst:
      "Thống nhất hướng này với khách trước (gọi điện, email, chat…) rồi mới bấm — khách không chọn trên hệ thống.",
    confirm: "Thực hiện",
    success: "Đã thực hiện thẻ giao thiếu",
    failedTitle: "Không thực hiện được",
  },
  list: {
    title: "Thẻ giao thiếu chờ Sale",
    caption: (count: number) => `${count} thẻ`,
    truncated: (limit: number) =>
      `Đang hiện ${limit} thẻ đầu tiên máy chủ trả về. Mở chi tiết đơn để xem thẻ của một đơn.`,
    emptyTitle: "Không có thẻ giao thiếu chờ Sale",
    emptyDescription:
      "Thẻ chờ Sale chọn hướng, và thẻ đã chọn sẵn bớt (trong ngưỡng / quá hạn) chờ Sale thực hiện, hiện ở đây.",
    columns: {
      card: "Thẻ",
      order: "Đơn hàng",
      shipment: "Shipment",
      missing: "Thiếu",
      choice: "Hướng",
      due: "Hạn chốt hướng",
      status: "Trạng thái",
    },
    rowActions: (card: string) => `Thao tác — ${card}`,
    openOrder: "Mở đơn hàng",
  },
} as const;

/**
 * P7c (BE `ErrorCode`): giao bù đã xuất kho chưa bàn giao — chưa xuất kho thêm phần nào của đơn
 * (`SHORTFALL_MAKE_UP_IN_FLIGHT`, lệnh xuất kho / `plan.blockedBy`); giao bù đang trên đường — chỉ đóng phần còn lại /
 * chấm dứt sau khi có kết quả giao (`SHORTFALL_MAKE_UP_ON_ITS_WAY`).
 */
export const SHORTFALL_MAKE_UP_ERROR_MESSAGES = {
  SHORTFALL_MAKE_UP_IN_FLIGHT:
    "Đơn có giao bù đã xuất kho nhưng chưa bàn giao — chưa xuất kho thêm phần nào của đơn cho tới khi giao bù được bàn giao.",
  SHORTFALL_MAKE_UP_ON_ITS_WAY:
    "Giao bù của đơn đang trên đường — chỉ đóng phần còn lại / chấm dứt sau khi có kết quả giao của chuyến đó.",
} as const;

/**
 * Mã lỗi thẻ giao thiếu (hợp đồng API P7 §Lỗi, P8 §L1, §L4) → câu tiếng Việt. GT-43 bỏ ORDER_REDUCTION_NOT_REVERSIBLE và
 * ORDER_REDUCTION_MONEY_SETTLED (không còn huỷ bớt).
 */
export const SHORTFALL_ERROR_MESSAGES = {
  SHORTFALL_CARD_NOT_ACTIONABLE:
    "Thẻ không còn chờ Sale, hoặc hướng đã chọn không còn làm được (đợt sau vừa release, đơn đã đổi). Dữ liệu đã được tải lại.",
  SHORTFALL_REDUCTION_IN_PLACE:
    "Phần thiếu này đã được bớt hoặc giao bù — việc đó là cuối cùng, không sửa kết quả giao theo cách này.",
  SHORTFALL_CARD_NOT_FOUND: "Không tìm thấy thẻ giao thiếu. Dữ liệu đã được tải lại.",
  // P8 §L1: targetBatchId không còn là đợt sau chưa release (màn hình cũ) — đọc lại thẻ rồi chọn lại
  DELIVERY_BATCH_NOT_NEXT:
    "Đợt sau của hướng “giao bù kèm đợt sau” đã đổi (vừa release). Thẻ đã được tải lại — chọn lại hướng.",
  ...SHORTFALL_MAKE_UP_ERROR_MESSAGES,
} as const;
