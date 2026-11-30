/**
 * Words of the Sales shipping estimate on a quote (HOP-DONG-API-2 §C5, E-BO2 / E-BO3). Internal reference only: never on
 * the quote PDF nor shown to the customer.
 */

/** E-BO2: SE1 waits this long after the last line change (the contract fixes 400 ms). */
export const QUOTE_SHIPPING_ESTIMATE_DEBOUNCE_MS = 400;

/**
 * SE1 / SE2 take at most this many cartons on one line (BE `QuoteShippingEstimateRequests.Line` `@Max(3000)`, BE-2 review
 * S2-1): no estimate places more. A quote line may carry more; the estimate box simply does not estimate it.
 */
export const QUOTE_SHIPPING_ESTIMATE_MAX_LINE_CARTONS = 3000;

export const QUOTE_SHIPPING_LABELS = {
  title: "Ước lượng vận chuyển",
  /** Fixed note under every estimate (E-BO2). */
  note: "Tham khảo nội bộ. Kho xếp xe thực tế và có thể ghép đơn khác.",
  totals: (cartons: string, volume: string, weight: string) =>
    `${cartons} thùng · ${volume} m³ · ${weight} kg`,
  noLines: "Chọn SKU và nhập số thùng để ước lượng.",
  loading: "Đang tính số thùng, thể tích và khối lượng…",
  failed: "Không tính được số thùng, thể tích và khối lượng.",
  retry: "Thử lại",
  /**
   * A form line over `QUOTE_SHIPPING_ESTIMATE_MAX_LINE_CARTONS`: not sent to SE1 / SE2; also what a 400 on
   * `lines[i].cartons` reads, named by the form's line number.
   */
  lineOverCap: (lineNos: string, max: string) =>
    `Dòng ${lineNos}: quá ${max} thùng — ước lượng tối đa ${max} thùng một dòng.`,
  missingTitle: "chưa ước lượng được",
  missingReason: {
    NO_CARTON: "chưa có quy cách thùng",
    NO_CARTON_SIZE: "thùng thiếu kích thước hoặc khối lượng",
    UNKNOWN_SKU: "không tìm thấy SKU",
    UNKNOWN: "chưa đủ dữ liệu thùng",
  },
  vehicles: {
    button: "Ước lượng số xe",
    running: "Đang ước lượng số xe…",
    wholeTitle: "Cả đơn — ước lượng",
    perBatchTitle: "Mỗi đợt (chia đều) — ước lượng",
    columns: {
      type: "Loại xe",
      vehicles: "Số xe",
      lastFill: "Độ đầy xe cuối",
      price: "Giá thuê tham khảo",
      total: "Tổng chi phí tham khảo",
    },
    /** The cheapest complete, priced option (QUYET-DINH B9): the business hires its own vehicles. */
    suggested: "Đề xuất - chi phí thấp nhất",
    unplaced: (cartons: string) => `còn ${cartons} thùng chưa xếp được`,
    budgetExhausted: "hết thời gian tính, có thể dư xe",
    /** `timedOut`: the type was not planned in time, nothing placed — no figure to show. */
    timedOut: "Hết thời gian tính, thử lại",
    /** `cutOff`: every option of a set timed out; the BE returned the answer but did not keep it as the latest. */
    cutOff: "Hết thời gian tính cho mọi loại xe — kết quả này không được lưu. Bấm lại để tính.",
    empty: "Không có phương án xe nào.",
    stale: "Các dòng đã đổi sau lần ước lượng này — bấm lại để tính theo số mới.",
    computed: (at: string, by: string) => `Tính lúc ${at} · ${by}`,
  },
  /** SE2 errors (HOP-DONG-API-2 §B1.2, vi text) and the usual refusals. */
  errors: {
    QUOTE_SHIPPING_ESTIMATE_NOTHING_ESTIMABLE:
      "Không dòng nào có quy cách thùng đủ kích thước và khối lượng để ước lượng.",
    QUOTE_SHIPPING_ESTIMATE_NO_VEHICLE_TYPE: "Chưa có loại xe nào đang dùng để ước lượng.",
    QUOTE_SHIPPING_ESTIMATE_TOO_MANY_CARTONS: "Số thùng quá lớn để ước lượng một lần.",
    NOT_FOUND: "Không tìm thấy báo giá này nữa — tải lại trang.",
    RATE_LIMITED: "Đã ước lượng quá nhiều lần trong một phút — đợi một chút rồi bấm lại.",
    fallback: "Không ước lượng được số xe — thử lại sau.",
  },
  /** Quote detail card (E-BO3, SE3). */
  card: {
    latest: "Lần ước lượng gần nhất",
    sentTitle: "Bản chụp lúc gửi khách",
    sent: (revision: number, at: string, by: string) => `Bản sửa ${revision} · gửi ${at} · ${by}`,
    batches: (count: number) => `${count} đợt giao dự kiến`,
    noVehicles: "Không có số xe (chưa ước lượng số xe cho đúng các dòng đã gửi).",
    /** Beside the run button on a saved draft: the snapshot at sending keeps the vehicles of this run. */
    runHint: "Theo đúng các dòng và số đợt của nháp này; gửi khách sẽ lưu số xe vào bản chụp.",
    empty: "Không có ước lượng",
    loading: "Đang tải ước lượng vận chuyển…",
    failed: "Không tải được ước lượng vận chuyển.",
  },
} as const;

export type QuoteShippingMissingReason = keyof typeof QUOTE_SHIPPING_LABELS.missingReason;
