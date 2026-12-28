/**
 * Kế toán nhập giá vốn cho một yêu cầu xin giá (quyết định 18/12/2026; hợp đồng API §4: `costing-facts`, `costs`,
 * `cost-return`). File riêng, import thẳng `@/constants/labels-cost-pricing`. Nhãn 1–3 chữ. Trạng thái và nhãn của yêu
 * cầu: `quote-costing.ts`, `labels-pricing-request.ts`; nguồn giá vốn: `COST_SHEET_ORIGIN_LABELS`.
 */

import type { PricingRequestStatus } from "./quote-costing";

/** Chỉ ở trạng thái này Kế toán nhập giá vốn hoặc trả lại Sale (hợp đồng §2.8, §4.2). */
export const COSTING_OPEN_STATUS = "AWAITING_COST" satisfies PricingRequestStatus;
/** Đã có giá vốn: màn đọc `GET …/costs` (§4.3). */
export const COSTED_STATUSES = [
  "COSTED",
  "QUOTED",
] as const satisfies readonly PricingRequestStatus[];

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
    delivery: "Giao tới",
    dates: "Ngày giao",
    feasibilityNote: "Ghi chú Điều phối",
    /** One warehouse prints and ships the whole order: the ones that can, as "Xác nhận đáp ứng" names them. */
    warehousesTitle: (n: number) => `Kho in được cả yêu cầu (${n})`,
    nonePrintsAll: "Không kho nào in được cả yêu cầu",
    warehouse: "Kho",
    code: "Mã",
    address: "Địa chỉ",
    belowMoqNote: "Dưới tối thiểu",
    totals: "Tổng",
    totalCartons: (n: string) => `${n} thùng`,
    totalUnits: (n: string) => `${n} cái`,
    volume: (n: string) => `${n} m³`,
    weight: (n: string) => `${n} kg`,
  },
  batch: {
    title: "Theo đợt",
    titleCount: (n: number) => `Theo đợt (${n})`,
    no: "Đợt",
    date: "Ngày giao",
    cartons: "Số thùng",
    volume: "Thể tích (m³)",
    weight: "Khối lượng (kg)",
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
    warehouses: (n: number) => `Kho in được (${n})`,
    noWarehouse: "Chưa có kho",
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
    sku: "SKU",
    cartons: "Số thùng",
    unitCost: "Giá vốn / cái",
    unitCostHint: "Gồm vận chuyển",
    suffix: "₫/cái",
    lineLabel: (sku: string) => `Giá vốn / cái của ${sku}`,
    last: "Lần trước",
    applyLast: (sku: string) => `Dùng giá lần trước cho ${sku}`,
    validUntil: "Hiệu lực đến",
    validityHint: "Trống: theo chính sách",
    note: "Ghi chú",
    save: "Lưu giá vốn",
    saving: "Đang lưu…",
    back: "Quay lại",
    more: "Thao tác khác",
    saved: "Đã lưu giá vốn.",
    /** On the page once the Accountant has dealt with the request here, beside the next one waiting. */
    done: {
      costed: "Đã có giá vốn, Sale lập được báo giá.",
      returned: "Đã trả lại, chờ Sale gửi bản sửa.",
    },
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
