/**
 * Labels shared by the settings screens (freight distance policy, the shared settings table, the point field). Moved out
 * of the removed pricing-settings screen (BE PR #680 dropped its threshold and default plate fees, V20270420002110).
 */

export const SETTINGS_LABELS = {
  /** Page name of a settings load error (was "Cài đặt giá" on the removed page). */
  title: "Cài đặt",
  offline: "Mất kết nối — thay đổi chưa được lưu.",
  removeBandDescription:
    "Bỏ mốc này khỏi bản đang chỉnh? Biểu phí đang áp dụng chỉ đổi khi bạn lưu phiên bản mới.",
  search: "Tìm kiếm chính",
  searchInTable: "Tìm trong bảng",
  visibleColumns: "Cột hiển thị",
  sort: "Sắp xếp",
  noResults: "Không tìm thấy kết quả",
  reset: "Bỏ bộ lọc",
  addSku: "Thêm SKU vào đợt",
  removeSku: "Bỏ SKU",
  discardTitle: "Chưa lưu thay đổi",
  discardDescription: "Bạn có muốn bỏ các thay đổi chưa lưu?",
  discard: "Bỏ thay đổi",
  history: "Lịch sử thay đổi",
  note: "Lý do thay đổi",
  save: "Lưu thay đổi",
  edit: "Sửa",
  who: "Người thay đổi",
  when: "Thời điểm",
  before: "Trước",
  after: "Sau",
  action: "Thao tác",
  empty: "Chưa có dữ liệu",
  retry: "Thử lại",
  loading: "Đang tải…",
  saved: "Đã lưu cài đặt",
  noRead: "Bạn không có quyền xem cài đặt này.",
  noEdit: "Bạn chỉ có quyền xem.",
  policy: "Biểu phí vận chuyển theo khoảng cách",
  version: "Phiên bản",
  versions: "Lịch sử phiên bản",
  policyDescription:
    "Lưu thành phiên bản mới. Mốc đầu bắt đầu tại 0 km, các mốc tiếp nối và chỉ mốc cuối không có trần.",
  code: "Mã mốc",
  fromKm: "Từ km",
  toKm: "Đến km",
  open: "Trở lên",
  dropFee: "Phí điểm giao (VND)",
  pricePerM3: "Đơn giá m³ (VND)",
  extraKm: "Phụ phí/km vượt (VND)",
  minimumFee: "Phí tối thiểu (VND)",
  roundingStep: "Bước làm tròn (VND)",
  addBand: "Thêm mốc",
  removeBand: "Xoá mốc",
  warehouse: "Kho",
  estimate: "Thử tính phí vận chuyển",
  destination: "Địa chỉ giao",
  band: "Mốc chọn bằng tay",
  automatic: "Theo khoảng cách đường bộ",
  volume: "Thể tích (m³)",
  cartons: "Số thùng",
  sku: "SKU",
  batches: "Đợt giao",
  addBatch: "Thêm đợt",
  removeBatch: "Xoá đợt",
  total: "Tổng phí (chưa VAT)",
  volumeFee: "Phí thể tích",
  extraKmFee: "Phí vượt km",
  subtotal: "Trước tối thiểu/làm tròn",
  fee: "Phí đợt",
  minimumApplied: "Đã áp dụng mức tối thiểu",
  manual: "Mốc chọn tay",
  unknown: "—",
  distance: "Khoảng cách (km)",
  batchLabel: (n: number) => `Đợt giao ${n}`,
  statuses: {
    ROAD: "Theo đường bộ",
    // Gộp địa chỉ kho 05/12: mã giữ nguyên, nghĩa là địa chỉ kho chưa có toạ độ
    NO_ORIGIN: "Kho chưa có toạ độ",
    NO_DESTINATION: "Địa chỉ chưa ghim",
    UNAVAILABLE: "Chưa có km",
  },
} as const;

export const SETTINGS_MESSAGES = {
  percent: "Nhập từ 0 đến dưới 100, tối đa hai chữ số thập phân.",
  required: "Vui lòng nhập giá trị hợp lệ.",
  noteRequired: "Ghi lý do thay đổi.",
  noteLength: "Lý do tối đa 500 ký tự.",
  money: "Nhập số đồng chẵn từ 0 trở lên, tối đa 15 chữ số.",
  bands:
    "Cần từ 1 đến 10 mốc. Mốc phải tăng dần, tối đa 2000 km, một chữ số thập phân; chỉ mốc cuối không có trần.",
  code: "Mã mốc gồm 1–10 chữ in hoa hoặc chữ số, không trùng nhau.",
  extra: "Chỉ mốc cuối có phụ phí mỗi km vượt.",
  rounding: "Bước làm tròn từ 1 đến 1.000.000 đồng.",
  batch: "Nhập thể tích m³ hoặc SKU và số thùng, không nhập cả hai.",
  point: "Chọn từ gợi ý",
  /** Khung Việt Nam của BE (lat 6–24, lng 102–118) — ghim kéo ra ngoài thì chặn ở FE. */
  outside: "Điểm ngoài Việt Nam",
  addressLength: "Địa chỉ tối đa 500 ký tự",
  /** BE `FreightDistancePolicyService.estimate`: no warehouse and no band → 400 "Name the warehouse, or choose a band". */
  warehouseOrBand: "Chọn kho xuất phát hoặc chọn mốc khoảng cách.",
  failed: "Không tải được dữ liệu. Vui lòng thử lại.",
} as const;
export const SETTINGS_ERRORS = {
  OPTIMISTIC_LOCK:
    "Dữ liệu đã được người khác thay đổi. Đóng hộp thoại rồi mở lại để xem bản mới trước khi lưu.",
} as const;
