/**
 * Kho xuất của đơn — chọn kho và giữ hàng, do Điều phối chọn (BE `ShippingWarehouseController`, docs 17 §4.2 bước 2-3,
 * BR-21, BR-22, BR-25). Mỗi đơn có đúng một kho, vừa in vừa giao (ADR-0023): kho phải in được mọi dòng. Chọn xong hệ thống giữ ở kho đó nguyên thùng, phần có sẵn, không hạn; phần thiếu
 * được giữ tiếp khi hàng nhập kho. Chọn kho thiếu chỗ cho phần phải sản xuất chỉ bị cảnh báo, không bị chặn.
 */

/** Kết quả giữ hàng sau khi chọn kho: đủ / một phần / chưa giữ được thùng nào. */
export const ORDER_SHIPPING_WAREHOUSE_OUTCOMES = ["full", "partial", "none"] as const;

/**
 * BE `Options.changeLock` (HOP-DONG-API-1 §C-W W-1): vì sao không chọn / đổi kho được lúc này — điều kiện đầu tiên
 * đúng theo thứ tự: đơn không còn ở bước chọn kho (không phải Đã xác nhận / Đang chờ hàng, hoặc chưa trả theo hợp đồng) →
 * `ORDER_STATUS`; đã giữ hàng ở kho đang chọn → `STOCK_HELD`; đã gửi đơn sản xuất về kho đó → `PRODUCTION_ORDER_SENT`
 * (docs 17 §4.2 bước 2, BR-22). `NONE` = chọn được.
 */
export const SHIPPING_WAREHOUSE_CHANGE_LOCKS = [
  "NONE",
  "ORDER_STATUS",
  "STOCK_HELD",
  "PRODUCTION_ORDER_SENT",
] as const;
export type ShippingWarehouseChangeLock = (typeof SHIPPING_WAREHOUSE_CHANGE_LOCKS)[number];

export const ORDER_SHIPPING_WAREHOUSE_LABELS = {
  card: {
    title: "Kho xuất",
    none: "Chưa chọn kho xuất",
    noneHint: "Chờ chọn kho",
    /** Có tên (BE#488) thì "Kho xuất: Kho Hà Nội (HAN)", không thì chỉ mã như BE cũ. */
    chosen: (code: string, name?: string | null) =>
      name && name !== code ? `Kho xuất: ${name} (${code})` : `Kho xuất: ${code}`,
    chosenUnknown: "đã chọn",
    loading: "Đang tải tình trạng giữ hàng…",
    failed: "Không tải được tình trạng giữ hàng của đơn.",
    /** Đã có hàng giữ ở kho xuất → không đổi sang kho khác (docs 17 §4.2 bước 2, BR-22). */
    locked: "Đã giữ hàng ở kho này nên không đổi sang kho khác được.",
    choose: "Chọn kho xuất",
    change: "Đổi kho xuất",
  },
  coverage: {
    // The fact only; what follows from it is the tooltip (`*Hint`)
    full: "Đã giữ đủ hàng",
    fullHint: "Quản lý kho có thể xuất kho cho đơn.",
    partial: (held: number, total: number) =>
      `Đã giữ ${held.toLocaleString("vi-VN")}/${total.toLocaleString("vi-VN")} thùng`,
    partialHint: "Phần còn thiếu sẽ được giữ tiếp khi hàng nhập kho.",
    nothing: "Chưa giữ thùng nào",
    nothingHint: "Hàng sẽ được giữ khi nhập kho; phần thiếu cần đơn sản xuất.",
    lines: "Theo dòng hàng",
    batches: "Theo đợt giao",
    lineHeld: (held: number, total: number) =>
      `${held.toLocaleString("vi-VN")}/${total.toLocaleString("vi-VN")} thùng`,
    batchTitle: (seq: number) => `Đợt ${seq}`,
    batchFull: "đủ hàng",
    batchShort: (missing: number) => `thiếu ${missing.toLocaleString("vi-VN")} thùng`,
  },
  dialog: {
    title: "Chọn kho xuất",
    description: (orderNumber: string) => `Đơn ${orderNumber}`,
    loading: "Đang tải danh sách kho…",
    failed: "Không tải được danh sách kho.",
    empty: "Chưa có kho nào đang hoạt động.",
    groupLabel: "Kho xuất hàng",
    submit: "Chọn kho và giữ hàng",
    failedTitle: "Không chọn được kho xuất",
    /** Kho đầu danh sách — thứ tự gợi ý của hệ thống (KE-HOACH §5.1). */
    recommended: "Gợi ý",
    details: "Chi tiết",
    warehouseCode: "Mã kho",
    current: "Đang chọn",
    /** "Có sẵn x/y thùng; thiếu z thùng phải sản xuất" (KE-HOACH §5.1, HOP-DONG-API-1 §E5); đủ hàng thì bỏ vế sau. */
    available: (cartons: number, total: number) =>
      cartons >= total
        ? `Có sẵn ${cartons}/${total} thùng`
        : `Có sẵn ${cartons}/${total} thùng; thiếu ${total - cartons} thùng phải sản xuất`,
    lineAvailable: (sku: string, available: number, cartons: number) =>
      `${sku}: ${available}/${cartons} thùng`,
    projectedFree: "Còn trống dự kiến",
    pending: "Đơn nháp",
    freeIfAllApproved: "Còn trống nếu gửi hết đơn nháp",
    needed: "Cần cho phần phải sản xuất",
    volume: (m3: string) => `${m3} m³`,
    short: (m3: string) => `Thiếu khoảng ${m3} m³`,
    projectedShort: (m3: string) => `Dự kiến thiếu khoảng ${m3} m³`,
    /**
     * Cảnh báo duy nhất khi phần phải sản xuất có thể không vừa chỗ trống (BE `exceedsProjected` / `exceedsIfAllApproved`)
     * — chỉ cảnh báo, vẫn chọn được (BR-25, KE-HOACH §5.1).
     */
    capacityWarning: "Kho có thể thiếu chỗ",
    /** Kho không in được cả đơn → không chọn được, nói vì sao (BE `unprintableLines`, `workshops`). */
    noWorkshop: "Chưa có xưởng đang dùng",
    cannotPrint: (lines: string) => `Không in được ${lines}`,
    nonePrints: "Không kho nào in được cả đơn.",
    workshops: "Xưởng",
    plates: "Đang giữ khuôn",
    singleHint: "Kho này được giữ hàng cho đơn ngay khi chọn.",
    /** Kho chọn khác kho của báo giá (quyết định chủ dự án 2026-12-06): chỉ nhắc, phí không đổi, không cần lý do. */
    quotedFee: (warehouseName: string) => `Phí đã tính theo kho ${warehouseName}`,
    /** Vì sao không chọn / đổi kho được (BE `changeLock`) — nút chọn bị khoá. */
    changeLock: {
      ORDER_STATUS: "Đơn không còn ở bước chọn kho",
      STOCK_HELD: "Đã giữ hàng tại kho này",
      PRODUCTION_ORDER_SENT: "Đã gửi đơn sản xuất cho kho này",
    } satisfies Record<Exclude<ShippingWarehouseChangeLock, "NONE">, string>,
    /** Chọn kho khác kho gợi ý trong khi kho gợi ý đang có hàng của đơn (KE-HOACH §5.1). */
    confirmOther: {
      title: "Không dùng hàng có sẵn ở kho gợi ý?",
      description: (recommended: string, cartons: number, chosen: string) =>
        `Kho gợi ý ${recommended} có sẵn ${cartons} thùng cho đơn này. Chọn ${chosen} thì không dùng số thùng đó.`,
      confirm: "Vẫn chọn kho này",
      cancel: "Quay lại",
    },
  },
  /** Câu báo thành công theo kết quả giữ hàng (toast). */
  success: {
    full: "Đã chọn kho xuất và giữ đủ hàng cho đơn",
    partial: (held: number, total: number) =>
      `Đã chọn kho xuất và giữ ${held}/${total} thùng. Phần thiếu sẽ được giữ tiếp khi hàng nhập kho`,
    none: "Đã chọn kho xuất. Chưa có thùng nào để giữ, hàng sẽ được giữ khi nhập kho",
    /** Đổi kho làm huỷ đơn sản xuất nháp (BE `cancelledProductionOrders`). */
    cancelledDrafts: (codes: string) => `Đã huỷ đơn sản xuất nháp ${codes}. Lập lại ở kho mới.`,
  },
} as const;
