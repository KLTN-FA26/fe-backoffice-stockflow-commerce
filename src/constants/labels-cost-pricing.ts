/**
 * Kế toán nhập giá vốn cho một yêu cầu xin giá (quyết định 18/12/2026; hợp đồng API §4: `costing-facts`, `costs`,
 * `cost-return`). File riêng, import thẳng `@/constants/labels-cost-pricing`. Nhãn 1–3 chữ.
 */

/**
 * BE `PricingRequest.Status` (hợp đồng §1). ASSUMPTION: bản chung của lane yêu cầu xin giá sẽ nằm ở hằng của nó; khi có,
 * màn này đọc từ đó — chỉ giữ ở đây để màn nhập giá vốn không import feature khác.
 */
export const PRICING_REQUEST_STATUSES = [
  "AWAITING_ROUTE",
  "AWAITING_COST",
  "COSTED",
  "QUOTED",
  "RETURNED",
  "CANCELLED",
  "SUPERSEDED",
] as const;
export type PricingRequestStatus = (typeof PRICING_REQUEST_STATUSES)[number];

/** Chỉ ở trạng thái này Kế toán nhập giá vốn hoặc trả lại Sale (hợp đồng §2.8, §4.2). */
export const COSTING_OPEN_STATUS = "AWAITING_COST" satisfies PricingRequestStatus;
/** Đã có giá vốn: màn đọc `GET …/costs` (§4.3). */
export const COSTED_STATUSES = [
  "COSTED",
  "QUOTED",
] as const satisfies readonly PricingRequestStatus[];

export const PRICING_REQUEST_STATUS_LABELS: Readonly<Record<PricingRequestStatus, string>> = {
  AWAITING_ROUTE: "Chờ phương án",
  AWAITING_COST: "Chờ giá vốn",
  COSTED: "Đã có giá vốn",
  QUOTED: "Đã báo giá",
  RETURNED: "Trả lại Sale",
  CANCELLED: "Đã huỷ",
  SUPERSEDED: "Đã thay",
};

export const PRICING_REQUEST_STATUS_TONES = {
  AWAITING_ROUTE: "warning",
  AWAITING_COST: "warning",
  COSTED: "positive",
  QUOTED: "positive",
  RETURNED: "danger",
  CANCELLED: "neutral",
  SUPERSEDED: "neutral",
} as const satisfies Record<PricingRequestStatus, "warning" | "positive" | "danger" | "neutral">;

/** Nguồn của một giá vốn (§4.3 `origin`, cộng nguồn của bảng cũ theo SKU). */
export const COST_ORIGIN_LABELS: Readonly<Record<string, string>> = {
  ENTERED: "Kế toán nhập",
  EXTENDED: "Gia hạn",
  COPIED_FROM_PARENT: "Chép từ mã cũ",
  REUSED: "Dùng lại",
  ROUTE_CHANGE: "Đổi phương án",
};

/** Giới hạn BE (§4.2, §2.8): giá vốn nguyên ≥ 1, ghi chú ≤ 500, lý do 1–500. */
export const COSTING_LIMITS = {
  unitCostDigitsMax: 15,
  noteMax: 500,
  reasonMax: 500,
} as const;

export const COSTING_LABELS = {
  pageTitle: "Nhập giá vốn",
  notFoundTitle: "Không tìm thấy yêu cầu",
  notFoundDescription: "Yêu cầu không tồn tại hoặc đường dẫn không hợp lệ.",
  forbiddenDescription: "Bạn không có quyền xem thông số tính giá.",
  noReadDescription: "Tài khoản của bạn chưa được cấp quyền xem thông số tính giá.",
  revision: (n: number) => `Lần ${n}`,
  facts: {
    title: "Thông số tính giá",
    copy: "Sao chép thông số",
    copied: "Đã sao chép thông số.",
    general: "Chung",
    customer: "Khách hàng",
    delivery: "Giao đến",
    batches: "Số đợt",
    dates: "Ngày giao",
    warehouse: "Kho xuất",
    producers: "Xưởng in",
    productionNote: "Ghi chú sản xuất",
    totals: "Tổng",
    totalCartons: (n: string) => `${n} thùng`,
    totalUnits: (n: string) => `${n} cái`,
    volume: (n: string) => `${n} m³`,
    weight: (n: string) => `${n} kg`,
  },
  batch: {
    title: "Theo đợt",
    no: "Đợt",
    cartons: "Số thùng",
    volume: "Thể tích",
    weight: "Khối lượng",
    label: (n: number) => `Đợt ${n}`,
  },
  line: {
    product: "Sản phẩm",
    material: "Chất liệu",
    method: "Cách in",
    layout: "Bố cục",
    colours: "Số màu",
    inks: "Mực",
    plates: "Số khuôn",
    plateFee: "Phí khuôn",
    plateReuse: { REUSABLE: "Dùng lại", PER_RUN: "Mỗi lần in" } as Readonly<Record<string, string>>,
    plateExpired: "Hết hạn",
    producer: "Xưởng in",
    perCarton: "Cái / thùng",
    cartons: "Số thùng",
    units: "Tổng cái",
    carton: "Thùng (mm)",
    cartonVolume: "Thể tích thùng",
    cartonWeight: "Khối lượng thùng",
    lineVolume: "Tổng thể tích",
    lineWeight: "Tổng khối lượng",
    perBatch: "Theo đợt",
    files: "Tệp",
    printReady: "File in",
    technicalSpec: "Thông số kỹ thuật",
    white: "trắng",
    spot: "pha",
    special: "đặc biệt",
  },
  entry: {
    title: "Giá vốn",
    unitCost: "Giá vốn / cái",
    unitCostHint: "Gồm vận chuyển",
    suffix: "₫/cái",
    lineLabel: (sku: string) => `Giá vốn / cái — ${sku}`,
    last: "Lần trước",
    applyLast: (sku: string) => `Dùng giá lần trước cho ${sku}`,
    validUntil: "Hiệu lực đến",
    validityHint: "Trống: theo chính sách",
    note: "Ghi chú",
    save: "Lưu giá vốn",
    saved: "Đã lưu giá vốn.",
    returnToSales: "Trả lại Sale",
    returnTitle: "Trả lại Sale",
    returnDescription: "Sale sửa rồi gửi lại.",
    returnReason: "Lý do",
    returned: "Đã trả lại Sale.",
    notOpen: "Yêu cầu không chờ giá vốn",
  },
  costs: {
    title: "Giá vốn đã nhập",
    sku: "SKU",
    unitCost: "Giá vốn / cái",
    floor: "Giá sàn",
    suggested: "Giá đề xuất",
    validUntil: "Hiệu lực đến",
    origin: "Nguồn",
    sheet: "Bảng",
    open: "Mở",
    reusedFrom: (n: string) => `Dùng lại từ ${n}`,
    loadFailed: "Không tải được giá vốn",
  },
  err: {
    unitCost: "Số VND nguyên ≥ 1, tối đa 15 chữ số",
    digitsOnly: "Chỉ gõ chữ số",
    untilBeforeToday: "Không trước hôm nay",
    note: "Tối đa 500 ký tự",
  },
} as const;
