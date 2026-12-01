/**
 * Words and bounds of the shipping fee on a quote (VC-1 … VC-5, VC-10; HOP-DONG-API shipping-fee-2026-12-01 §1, §3.3):
 * the per-batch vehicle budget, the per-line surcharges Sales set from it, and the snapshot kept at each send. Everything
 * but the one SHIPPING_FEE line is internal: never on the quote PDF, never shown to the customer.
 */

import type { FreightNotPricedReasonCode, FreightRouteKindCode } from "./statuses";

/** HOP-DONG-API §1.6, O-21: surcharge per carton, whole VND 0..10 000 000 (BE `@DecimalMax("10000000")`). */
export const QUOTE_SHIPPING_SURCHARGE_MAX = 10_000_000;

/** HOP-DONG-API §1.1: planned delivery batches 1..20 (BE `@Max(20)`, `ContractTerms.MAX_ROWS`). */
export const QUOTE_BATCHES_MAX = 20;

/** HOP-DONG-API §3.3 Q3: one `/budget` line carries 1..60 000 cartons (BE `cartons: 1..60000`). */
export const QUOTE_SHIPPING_BUDGET_MAX_LINE_CARTONS = 60_000;

/** HOP-DONG-API §3.3 Q3: `/budget` takes 1..50 lines (as a quote does). */
export const QUOTE_SHIPPING_BUDGET_MAX_LINES = 50;

/** Shared words: the carton totals and the legacy (pre-budget) snapshots still shown on old quotes. */
export const QUOTE_SHIPPING_LABELS = {
  title: "Phí vận chuyển",
  note: "Tham khảo nội bộ — khách chỉ thấy một dòng phí vận chuyển.",
  totals: (cartons: string, volume: string, weight: string) =>
    `${cartons} thùng · ${volume} m³ · ${weight} kg`,
  retry: "Thử lại",
  missingTitle: "chưa ước lượng được",
  missingReason: {
    NO_CARTON: "chưa có quy cách thùng",
    NO_CARTON_SIZE: "thùng thiếu kích thước hoặc khối lượng",
    UNKNOWN_SKU: "không tìm thấy SKU",
    UNKNOWN: "chưa đủ dữ liệu thùng",
  },
  /** Vehicles of a snapshot sent before the budget (HOP-DONG-API-2 §C5): kept readable on old quotes. */
  vehicles: {
    wholeTitle: "Cả đơn — ước lượng",
    perBatchTitle: "Mỗi đợt (chia đều) — ước lượng",
    columns: {
      type: "Loại xe",
      vehicles: "Số xe",
      lastFill: "Độ đầy xe cuối",
      price: "Giá thuê tham khảo",
      total: "Tổng chi phí tham khảo",
    },
    suggested: "Đề xuất - chi phí thấp nhất",
    unplaced: (cartons: string) => `còn ${cartons} thùng chưa xếp được`,
    budgetExhausted: "hết thời gian tính, có thể dư xe",
    timedOut: "Hết thời gian tính, thử lại",
    empty: "Không có phương án xe nào.",
  },
  /** Quote detail card. */
  card: {
    title: "Ngân sách vận chuyển",
    latest: "Lần ước tính gần nhất",
    sentTitle: "Bản chụp lúc gửi khách",
    sent: (revision: number, at: string, by: string) => `Bản sửa ${revision} · gửi ${at} · ${by}`,
    batches: (count: number) => `${count} đợt giao dự kiến`,
    noVehicles: "Không có số xe (chưa ước lượng số xe cho đúng các dòng đã gửi).",
    runHint:
      "Theo đúng địa chỉ, kho, các dòng và số thùng từng đợt của nháp đã lưu; gửi khách cần ước tính này.",
    sentFee: "Phí vận chuyển gửi khách",
    currentFee: "Phí vận chuyển của nháp",
    empty: "Chưa có ước tính ngân sách.",
    loading: "Đang tải ngân sách vận chuyển…",
    failed: "Không tải được ngân sách vận chuyển.",
  },
} as const;

export type QuoteShippingMissingReason = keyof typeof QUOTE_SHIPPING_LABELS.missingReason;

/** The budget box on the quote form and the card on the quote detail (HOP-DONG-API §1.3–§1.6, §5.1). */
export const QUOTE_SHIPPING_BUDGET_LABELS = {
  run: "Ước tính ngân sách",
  running: "Đang ước tính ngân sách…",
  needs: {
    warehouse: "Chọn kho dự kiến xuất để ước tính.",
    destination: "Chọn địa chỉ giao (hoặc tỉnh / thành giao) để ước tính.",
    lines: "Chọn SKU và nhập số thùng để ước tính.",
    batches: "Sửa số thùng từng đợt cho hợp lệ rồi ước tính.",
    lineOverCap: (lineNos: string, max: string) =>
      `Dòng ${lineNos}: quá ${max} thùng — ước tính tối đa ${max} thùng một dòng.`,
  },
  stale:
    "Dòng hàng, số thùng từng đợt, địa chỉ hoặc kho đã đổi sau lần ước tính này — bấm Ước tính ngân sách để tính lại.",
  savedStale: "Ước tính đã lưu không còn khớp báo giá — ước tính lại trước khi gửi khách.",
  unsavedQuote:
    "Báo giá chưa lưu: lưu nháp sẽ lưu luôn ước tính này nếu địa chỉ, kho, số đợt và số thùng từng đợt không đổi.",
  computed: (at: string, by: string) => `Tính lúc ${at} · ${by}`,
  summary: {
    region: "Ngân sách vận chuyển",
    estimatedCost: "Chi phí xe (chưa VAT)",
    contingency: "Dự phòng",
    budget: "Ngân sách vận chuyển",
    routeKind: "Tuyến",
    goods: "Hàng",
  },
  /** UNKNOWN (§1.3 review fix): an address, but no API carrier pickup point at the origin warehouse — or a new code. */
  routeKind: {
    INTRA_PROVINCE: "Nội tỉnh",
    INTER_PROVINCE: "Liên tỉnh",
    PROVINCE_ONLY: "Theo tỉnh / thành (chưa có địa chỉ)",
    UNKNOWN: "Chưa xác định tuyến",
  } satisfies Record<FreightRouteKindCode, string>,
  notPriced: {
    title: "Chưa ra được ngân sách",
    manual: "Nhập phụ phí từng dòng theo thoả thuận với khách.",
    /** Said of the estimate and of one batch alike (§1.3–§1.4, review fix 2026-12-01). */
    reason: {
      TIMED_OUT: "hết thời gian xếp xe cho mọi loại xe",
      // §1.3 review fix: the batch is priced on the first (cheapest complete) vehicle type only
      NO_PRICED_VEHICLE: "không loại xe nào xếp đủ hàng, hoặc loại xe được chọn chưa có giá",
      TOO_MANY_CARTONS: "một đợt quá 3.000 thùng, không ước tính",
      NOTHING_ESTIMABLE: "không có thùng nào đo được kích thước và khối lượng",
      NO_VEHICLE_TYPE: "chưa có loại xe nào đang dùng",
      TOO_MANY_COMPOSITIONS: "quá nhiều kiểu đợt khác nhau — gộp bớt hoặc nhập phụ phí tay",
      UNKNOWN: "chưa đủ dữ liệu",
    } satisfies Record<FreightNotPricedReasonCode | "UNKNOWN", string>,
  },
  batches: {
    caption: "Xe và giá từng đợt",
    columns: {
      batch: "Đợt",
      cartons: "Thùng",
      volume: "m³",
      vehicle: "Xe",
      source: "Nguồn giá",
      unitPrice: "Giá một xe (chưa VAT)",
      cost: "Chi phí (chưa VAT)",
    },
    batchNo: (n: number) => `Đợt ${n}`,
    vehicles: (count: string, name: string) => `${count} × ${name}`,
    lastFill: (percent: string) => `xe cuối đầy ${percent}%`,
    notPriced: (reason: string) => `Chưa có giá: ${reason}`,
  },
  priceSource: {
    AHAMOVE_ESTIMATE: "Giá Ahamove",
    RENTAL_PRICE: "Bảng giá thuê xe",
    UNKNOWN: "—",
  },
  /** Why the carrier's price was not used for a batch (HOP-DONG-API §1.3 `carrierPriceMissing`). */
  carrierPriceMissing: {
    NO_ADDRESS: "chưa có địa chỉ giao",
    NO_API_CARRIER: "chưa có hãng đặt xe qua API",
    NO_PICKUP_POINT: "kho chưa có điểm lấy hàng của hãng",
    INTER_PROVINCE: "tuyến liên tỉnh (Ahamove chỉ chạy nội tỉnh)",
    NO_SERVICE_CODE: "loại xe chưa gắn mã dịch vụ của hãng",
    // §1.3 review fix: the batch then takes this vehicle type's own rental price, never another type's carrier price
    CARRIER_REFUSED: "hãng từ chối báo giá loại xe này",
    CARRIER_NO_ANSWER: "hãng không trả lời",
    UNKNOWN: "không dùng được giá hãng",
  },
  whyNotCarrier: (reason: string) => `Không dùng giá Ahamove: ${reason}`,
  /** The carrier answered from a test environment (`carrierEnvironment` STAGING / FAKE, §1.3): not its real price. */
  testPrice: "Giá thử nghiệm — không phải giá thật của hãng",
  refusalCode: (code: string) => `mã ${code}`,
  surcharge: {
    title: "Phụ phí vận chuyển / thùng",
    hint: "Hệ thống gợi ý theo thể tích từng dòng; Sale sửa được từng dòng, không cần duyệt. Được để 0.",
    columns: {
      line: "Dòng",
      cartons: "Thùng",
      volume: "m³ / thùng",
      suggested: "Gợi ý / thùng",
      surcharge: "Phụ phí / thùng",
      lineFee: "Thành tiền",
    },
    useSuggestions: "Dùng gợi ý",
    inputLabel: (lineNo: number) => `Phụ phí vận chuyển / thùng dòng ${lineNo}`,
    invalid: (max: string) => `Phụ phí là số nguyên VND từ 0 đến ${max} đ / thùng`,
    unmeasured: "chưa đo được thùng — nhập tay",
    fee: "Phí vận chuyển = Σ phụ phí × thùng",
    missing: (count: number) =>
      `${count} dòng chưa có phụ phí — cần đủ mọi dòng trước khi gửi khách (được để 0).`,
    noFee: "Tổng phụ phí bằng 0: báo giá không có dòng phí vận chuyển.",
    budget: "Ngân sách",
    suggestedFee: "Phí theo gợi ý",
    difference: "Chênh lệch so với ngân sách",
    differenceNote: "Chỉ để tham khảo, không chặn gửi khách.",
    noBudget: "chưa có ngân sách",
  },
  /** `/budget` refusals (HOP-DONG-API §3.3 Q3), Vietnamese; another salesperson's customer reads as on every quote screen. */
  errors: {
    ADDRESS_NOT_FOUND: "Không tìm thấy địa chỉ giao này trong sổ địa chỉ của khách — chọn lại.",
    WAREHOUSE_NOT_FOUND: "Không tìm thấy kho dự kiến xuất — chọn lại.",
    QUOTE_DELIVERY_ADDRESS_INCOMPLETE:
      "Địa chỉ giao cần có người nhận, số điện thoại và phường / xã.",
    NOT_FOUND: "Không tìm thấy báo giá này nữa — tải lại trang.",
    RATE_LIMITED: "Đã ước tính quá nhiều lần trong một phút — đợi một chút rồi bấm lại.",
    VALIDATION_FAILED: "Số thùng từng đợt hoặc dữ liệu ước tính chưa hợp lệ — kiểm tra lại.",
    fallback: "Không ước tính được ngân sách vận chuyển — thử lại sau.",
  },
} as const;

/**
 * Fallback sentences of the quote refusals added for the shipping fee (HOP-DONG-API §3.1, `messages_vi`): shown when the
 * BE sends no Vietnamese message.
 */
export const QUOTE_FREIGHT_ERROR_MESSAGES = {
  QUOTE_DELIVERY_ADDRESS_REQUIRED: "Chọn địa chỉ giao trước khi gửi báo giá.",
  QUOTE_DELIVERY_ADDRESS_INCOMPLETE:
    "Địa chỉ giao cần có người nhận, số điện thoại và phường / xã.",
  QUOTE_ORIGIN_WAREHOUSE_REQUIRED: "Chọn kho dự kiến xuất trước khi gửi báo giá.",
  QUOTE_ORIGIN_WAREHOUSE_INACTIVE: "Kho đã chọn không còn hoạt động.",
  QUOTE_SHIPPING_FEE_DERIVED:
    "Phí vận chuyển bằng tổng phụ phí theo thùng của các dòng, không nhập tay.",
  QUOTE_SHIPPING_SURCHARGE_MISSING:
    "Mỗi dòng cần phụ phí vận chuyển / thùng (được để 0) trước khi gửi.",
  QUOTE_SHIPPING_ESTIMATE_STALE:
    "Hãy ước tính lại ngân sách vận chuyển: dòng hàng, số thùng từng đợt, địa chỉ hoặc kho đã đổi.",
  QUOTE_DELIVERY_ADDRESS_FIXED:
    "Đơn giao tới địa chỉ khách đã chấp nhận trên báo giá; muốn đổi thì đổi địa chỉ sau khi lên đơn.",
  QUOTE_CONVERSION_ADDRESS_REQUIRED:
    "Báo giá này chưa có địa chỉ giao: chọn địa chỉ giao của khách cho đơn.",
} as const;

export const QUOTE_FREIGHT_TOAST_MESSAGES = {
  addressCreated: "Đã thêm địa chỉ vào sổ địa chỉ của khách và chọn cho báo giá.",
} as const;
