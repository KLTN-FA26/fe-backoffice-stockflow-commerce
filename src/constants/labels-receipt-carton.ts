/**
 * Nhận hàng theo thùng có LPN (BE SCRUM-473 #197, FE SCRUM-494 / issue #104) — chữ hiển thị, câu lỗi, khổ nhãn.
 */

import { RECEIPT_CARTON_LIMITS } from "./numbers";

/** Khổ nhãn — BE `common.label.LabelFormat`. */
export const CARTON_LABEL_FORMATS = ["A4_SHEET", "THERMAL_ROLL"] as const;
export type CartonLabelFormat = (typeof CARTON_LABEL_FORMATS)[number];

export const CARTON_LABEL_FORMAT_LABELS = {
  A4_SHEET: "Tờ A4 — 24 nhãn 70×37 mm",
  THERMAL_ROLL: "Cuộn nhiệt — nhãn 60×40 mm",
} as const satisfies Record<CartonLabelFormat, string>;

/** Thẻ chọn khổ nhãn trong dialog in: tên khổ + cỡ nhãn (cùng nội dung `CARTON_LABEL_FORMAT_LABELS`, tách hai dòng). */
export const CARTON_LABEL_FORMAT_PARTS = {
  A4_SHEET: { name: "Tờ A4", detail: "24 nhãn 70×37 mm mỗi tờ" },
  THERMAL_ROLL: { name: "Cuộn nhiệt", detail: "Từng nhãn 60×40 mm" },
} as const satisfies Record<CartonLabelFormat, { name: string; detail: string }>;

/**
 * Mã lỗi BE khi lưu kiểm đếm có thùng / in nhãn → câu tiếng Việt (gộp vào `RECEIPT_ERROR_MESSAGES`).
 */
export const RECEIPT_CARTON_ERROR_MESSAGES = {
  // Phiếu mở bằng bàn giao: kho đếm nhiều nhất bằng số đã bàn giao
  RECEIPT_EXCEEDS_HANDOVER: "Vượt số thùng đã bàn giao",
  RECEIPT_PACKAGES_EXCEED_LINE: "Các thùng chứa nhiều hơn số lượng nhận của dòng",
  // Docs 03 §4.1 bước 5: dòng đã từng có thùng (kể cả Void) không bỏ được, không đổi đơn vị thùng khi còn thùng cũ
  RECEIPT_LINE_HAS_PACKAGES:
    "Dòng đã từng có thùng dán nhãn không bỏ khỏi phiếu được, cũng không đổi quy cách thùng khi còn thùng cũ. Muốn làm lại — huỷ phiếu rồi đếm lại",
  // BE #396 `GoodsReceiptServiceImpl.cartonUnit` dùng cả mã này khi thùng chưa đủ kích thước / khối lượng (docs 01 BR-03)
  RECEIPT_LINE_UNIT_INVALID:
    "Đơn vị không hợp lệ cho thùng: thùng phải theo một đơn vị đóng gói đang dùng và quy cách thùng đã khai đủ kích thước, khối lượng thùng đầy; dòng không có thùng thì đếm theo đơn vị cơ sở",
  UOM_CONVERSION_NOT_FOUND: "Mặt hàng không có đơn vị này",
  RECEIPT_PACKAGES_NOT_SUPPORTED: "Phiếu nhận hàng gia công không chia thùng — hãy đếm hàng lẻ",
  STOCK_PACKAGE_NOT_FOUND:
    "Không tìm thấy thùng này trên dòng (có thể đã bị thay đổi ở nơi khác). Dữ liệu đã được tải lại.",
  INVALID_STOCK_PACKAGE_TRANSITION:
    "Thùng không còn ở trạng thái cho phép thao tác này (đã huỷ, đã dùng hết hoặc thất lạc). Dữ liệu đã được tải lại.",
  STOCK_PACKAGE_WRONG_LOCATION:
    "Thùng không còn nằm ở khu QC của dòng — kiểm tra lại vị trí thùng. Dữ liệu đã được tải lại.",
  STOCK_PACKAGE_LABELS_EMPTY: "Không có thùng nào để in nhãn",
  STOCK_PACKAGE_LABELS_TOO_MANY: `Mỗi lần in tối đa ${RECEIPT_CARTON_LIMITS.labelsMax} nhãn thùng`,
} as const;

/** Chữ hiển thị của màn chia thùng / bảng thùng / in nhãn / QC theo thùng. */
export const RECEIPT_CARTON_LABELS = {
  cartons: "Thùng",
  newCarton: "Mới",
  loose: "Lẻ",
  unit: "Đơn vị thùng",
  splitAction: "Chia thùng",
  hideCartons: "Thu gọn",
  saveFirst: "Lưu kiểm đếm để chia thùng",
  noPackingUnit: "Mặt hàng chưa có đơn vị đóng gói",
  addCartons: "Thêm",
  addCount: (lineNo: number) => `Số thùng thêm dòng ${lineNo}`,
  newCartonLabel: (n: number) => `mới ${n}`,
  cartonsOf: (factor: number) => `thùng × ${factor}`,
  removeCarton: (lpn: string) => `Xoá thùng ${lpn}`,
  removeNewCarton: (label: string) => `Xoá thùng ${label}`,
  cartonQuantity: (label: string) => `SL thùng ${label}`,
  vsNominal: (diff: number) => (diff === 0 ? "đủ" : diff > 0 ? `dư ${diff}` : `thiếu ${-diff}`),
  summary: (cartons: number, units: number, loose: number) =>
    `${cartons} thùng · ${units} đơn vị · hàng lẻ ${loose}`,
  cellSummary: (cartons: number, loose: number) => `${cartons} thùng · lẻ ${loose}`,
  lockedHint:
    "Sau khi lưu, các thùng được cấp LPN và dòng này giữ nguyên dòng PO và số lô — muốn sửa lô phải huỷ phiếu và đếm lại. Kiểm tra lô trước khi in nhãn.",
  lotLocked: "Dòng đã có thùng — không đổi được số lô",
  skuLocked: "Dòng đã có thùng — không đổi được SKU",
  removeLineLocked: "Dòng đã có thùng — không bỏ khỏi phiếu được",
  unitLocked: "Bỏ hết thùng đã có LPN trước khi đổi đơn vị",
  confirmRemoveTitle: "Huỷ thùng đã dán nhãn?",
  confirmRemoveDescription: (lpn: string) =>
    `Thùng ${lpn} sẽ bị huỷ khi lưu kiểm đếm — nhãn đã in không còn hiệu lực.`,
  confirmRemoveAction: "Huỷ thùng",
  // Bảng dòng nhận + panel thùng của dòng
  column: "Thùng / Lẻ",
  openCartons: (sku: string) => `Xem thùng của ${sku}`,
  panelSubtitle: (cartons: number, loose: number, unit: string | null) =>
    `${cartons} thùng · lẻ ${loose}${unit ? ` · đơn vị ${unit}` : ""}`,
  headers: {
    lpn: "LPN",
    countedAt: "Đếm lúc",
    now: "Hiện còn",
    nominal: "Danh nghĩa",
    status: "Trạng thái",
    location: "Vị trí",
  },
  notCounted: "Chưa đếm",
  selectCarton: (lpn: string) => `Chọn thùng ${lpn} để in lại`,
  printLine: "In nhãn cả dòng",
  printLineAria: (sku: string) => `In nhãn thùng của ${sku}`,
  reprint: (count: number) => `In lại ${count} nhãn`,
} as const;

/** Dialog in nhãn thùng (BE trả PDF — xem trước rồi in / tải xuống). */
export const CARTON_PRINT_LABELS = {
  title: "In nhãn thùng",
  lineDescription: (count: number) =>
    `Nhãn cho ${count} thùng còn hiệu lực của dòng: LPN (chữ, QR, Code 128), SKU và SL đếm được / danh nghĩa.`,
  reprintDescription: (lpns: string) => `In lại nhãn: ${lpns}`,
  // Nút ở đầu trang phiếu nhận: in nhãn mọi thùng còn hiệu lực của cả phiếu
  receiptAction: "In nhãn LPN",
  receiptDescription: (count: number) =>
    `Nhãn cho ${count} thùng còn hiệu lực của phiếu: LPN (chữ, QR, Code 128), SKU và SL đếm được / danh nghĩa.`,
  format: "Khổ nhãn",
  generate: "Tạo file in",
  regenerate: "Tạo lại",
  printNow: "In",
  download: "Tải xuống",
  preview: "Xem trước nhãn thùng",
  close: "Đóng",
} as const;
