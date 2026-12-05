/**
 * Xếp thử một ô kệ (BE `BinPacker`, quyết định chủ sản phẩm 2026-12-04; kltn-docs 05 BR-03 / 06 BR-19 sau khi sửa): BE
 * đặt từng thùng vào ô — đứng thẳng, cách nhau và cách vách 10 mm, kê trọn trên mặt thùng dưới — và trả chỗ đặt để
 * vẽ 3D. Chỉ xem: không lưu, vị trí là một cách xếp có thật, người cất có thể xếp khác.
 */

export const BIN_PACKING_API = {
  /** Ô kệ như đang đứng (thùng trong ô + chỗ chuyến cất đang giữ). Quyền `inventory-stock-packages:READ`. */
  bin: "/inventory/stock-packages/bin-packing",
  /**
   * Mọi ô kệ có hàng của một kho / mọi ô của một kệ — bản đồ 3D (owner 2026-12-05), một request thay vì một request mỗi
   * ô. Cùng quyền `inventory-stock-packages:READ`; ô đang kiểm kê mù trả rỗng `countHidden` (docs 20 BR-07).
   */
  warehouse: "/inventory/stock-packages/bin-packing/warehouse",
  shelf: "/inventory/stock-packages/bin-packing/shelf",
  /** Ô kệ gợi ý của một nhiệm vụ cất, thêm thùng của nhiệm vụ (INCOMING). Quyền `putaway-tasks:READ`. */
  suggestion: (taskId: string, locationCode: string) =>
    `/putaway-tasks/${encodeURIComponent(taskId)}/suggestions/${encodeURIComponent(locationCode)}/packing`,
} as const;

export const BIN_PACKING_QUERY_KEYS = {
  bin: "bin-packing",
  warehouse: "warehouse-bin-packing",
  shelf: "shelf-bin-packing",
  suggestion: "putaway-suggestion-packing",
} as const;

/** Thùng đang đứng trong ô · chỗ một chuyến cất đang giữ · thùng sắp cất vào. */
export const BIN_PACKING_KINDS = ["STANDING", "RESERVED", "INCOMING"] as const;
export type BinPackingKind = (typeof BIN_PACKING_KINDS)[number];

/** Vì sao thùng không được xếp: thiếu kích thước (không tính) · hết chỗ. */
export const BIN_PACKING_LEFT_REASONS = ["UNMEASURED", "NO_SPACE"] as const;
export type BinPackingLeftReason = (typeof BIN_PACKING_LEFT_REASONS)[number];

/** BE `PutawayRanker.Refusal`: thùng to hơn ô · ô hết chỗ (xếp không lọt hoặc quá tải). */
export const BIN_PACKING_REFUSALS = ["DOES_NOT_FIT", "NO_ROOM"] as const;
export type BinPackingRefusal = (typeof BIN_PACKING_REFUSALS)[number];

/** Góc nhìn nhanh của khung 3D ô kệ. */
export const BIN_VIEW_KINDS = ["iso", "front", "top"] as const;
export type BinViewKind = (typeof BIN_VIEW_KINDS)[number];

export const BIN_PACKING_LIMITS = {
  // Modal xem 3D gần full màn: khung 3D lấy phần cao còn lại (trừ header, dòng thông số, footer), tối thiểu 380px
  viewerHeight: "max(380px, calc(100dvh - 19rem))",
  /** Khe giữa các thùng (BE `stockflow.inventory.bin-packing.clearance-mm`), chỉ để giải thích trên màn. */
  clearanceMm: 10,
} as const;

export const BIN_PACKING_LABELS = {
  open: "Xem 3D",
  openFor: (code: string) => `Xem 3D ô kệ ${code}`,
  title: (code: string) => `Xếp thử ô kệ ${code}`,
  description:
    "Hệ thống xếp thử từng thùng vào ô: thùng đứng thẳng, cách nhau và cách vách 10 mm, kê trọn trên thùng bên dưới. Đây là một cách xếp có thật — chỉ mang tính minh hoạ, người cất có thể xếp khác.",
  close: "Đóng",
  loading: "Đang xếp thử…",
  loadError: "Không tải được bản xếp thử",
  retry: "Thử lại",
  fits: "Lọt",
  doesNotFit: "Không lọt",
  verdict: "Kết quả",
  fill: "Đã dùng",
  fillPercent: (value: string) => `${value}% thể tích`,
  binSize: "Kích thước ô",
  binSizeValue: (w: string, l: string, h: string | null) =>
    h === null ? `${w} × ${l} m, không giới hạn cao` : `${w} × ${l} × ${h} m`,
  cartons: "Thùng đã xếp",
  undrawable:
    "Ô kệ chưa khai rộng / dài trên bản đồ kho — không xếp thử được, ô không giới hạn chỗ.",
  refusal: {
    DOES_NOT_FIT: "Thùng to hơn ô kệ",
    NO_ROOM: "Ô kệ không còn chỗ xếp thùng (hoặc quá tải trọng)",
  } satisfies Record<BinPackingRefusal, string>,
  kind: {
    STANDING: "Đang trong ô",
    RESERVED: "Chuyến cất đang giữ chỗ",
    INCOMING: "Thùng sắp cất",
  } satisfies Record<BinPackingKind, string>,
  leftTitle: (count: number) => `Thùng không xếp được (${count})`,
  leftReason: {
    UNMEASURED: "Chưa có kích thước thùng — không tính",
    NO_SPACE: "Hết chỗ",
  } satisfies Record<BinPackingLeftReason, string>,
  legend: "Chú giải",
  viewer: {
    ariaLabel: (code: string) => `Mô hình 3D ô kệ ${code}`,
    caption: "Chỉ mang tính minh hoạ — không phải vị trí thật của thùng",
    viewGroup: "Góc nhìn",
    views: { iso: "Chéo", front: "Trước", top: "Trên" } satisfies Record<BinViewKind, string>,
    openTop: "Tầng không giới hạn chiều cao",
    pickHint: "Bấm vào thùng để xem thông tin",
    dimWidth: (value: string) => `Rộng ${value} m`,
    dimLength: (value: string) => `Dài ${value} m`,
    dimHeight: (value: string) => `Cao ${value} m`,
    cartonSize: "Dài × rộng × cao",
    cartonSizeValue: (l: number, w: number, h: number) => `${l} × ${w} × ${h} mm`,
    closeCarton: "Bỏ chọn thùng",
  },
} as const;
