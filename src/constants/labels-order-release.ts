/**
 * Release đơn cho kho xuất (`POST /orders/{id}/release`, BE `OrderReleaseController`, docs 17 §4.2 bước 5, §4.5, BR-03):
 * quản lý kho của kho xuất release; hàng giữ được phân bổ vào các thùng LPN cụ thể. Không còn chọn hình thức giao
 * (mọi đơn giao nguyên chuyến, docs 17 BR-16).
 */
export const ORDER_RELEASE_LABELS = {
  button: "Xuất kho",
  title: "Xuất kho cho đơn",
  description: (orderNumber: string) =>
    `Chọn kho xuất hàng của đơn ${orderNumber}. Hàng đã giữ được phân bổ vào các thùng (LPN) cụ thể ở kho này và đơn chuyển sang Sẵn sàng thực hiện.`,
  warehousesEmpty: "Chưa có kho nào đang hoạt động.",
  warehouseLabel: "Kho xuất hàng",
  warehousePlaceholder: "Chọn kho",
  warehousesLoading: "Đang tải danh sách kho…",
  warehousesFailed: "Không tải được danh sách kho.",
  /** 403: seed BE chưa cấp `warehouse-warehouses:READ` cho vai trò này — nói rõ mã quyền thay vì "không tải được". */
  warehousesForbidden: "Tài khoản chưa được xem danh sách kho — nhờ quản trị cấp quyền",
  warehouseRequired: "Chọn kho xuất hàng",
  // Kho xuất đã chọn cho đơn (Điều phối chọn từ 18/12, hoặc hệ thống theo báo giá): hiện chữ, không bắt chọn lại
  chosenWarehouseUnknown: "Kho xuất đã chọn cho đơn",
  chosenWarehouseHint: "Kho này đã được chọn làm kho xuất của đơn.",
  submit: "Xuất kho",
  success: "Đã ra lệnh xuất kho cho đơn",
  failedTitle: "Không ra lệnh xuất kho được",
  /**
   * Cảnh báo khi mở hộp thoại (BE `GET /orders/{id}/release-warnings`, WF4-OVERDUE-WARN, docs 15 §4.3 bước 11): khách
   * có đợt thanh toán quá hạn. Không chặn release — Sale được báo riêng và có thể treo đơn.
   */
  overdueWarning: "Khách đang có đợt thanh toán quá hạn",
  /** Đợt giao của lịch giao (docs 17 §4.5, BR-29): release theo từng đợt, chỉ đợt kế tiếp. */
  batch: {
    label: "Đợt giao",
    hint: "Chỉ xuất kho được đợt giao kế tiếp — máy chủ kiểm khi xuất kho.",
    loading: "Đang tải lịch giao…",
    failed: "Không tải được lịch giao — để trống, máy chủ sẽ xuất kho đợt giao kế tiếp.",
    /** `window` là khoảng ngày đã định dạng dd/MM/yyyy (không dán ngày ISO của BE vào chữ); thiếu thì chỉ "Đợt N". */
    option: (seq: number, window: string | null) => `Đợt ${seq}${window ? ` · ${window}` : ""}`,
    released: "đã có lệnh xuất kho",
    states: {
      AWAITING_STOCK: "Đang chờ hàng",
      READY: "Sẵn sàng",
      IN_DELIVERY: "Đang giao",
      DELIVERED: "Đã giao",
      CLOSED: "Đã đóng",
      UNKNOWN: "Không rõ",
    },
    held: (held: number, total: number) => `Đã giữ ${held}/${total} thùng`,
  },
} as const;

/** BE `release-warnings.plan.kind` (D58 §2.F): lệnh release kế tiếp sẽ xuất gì. */
export const RELEASE_PLAN_KINDS = [
  "ORDER",
  "BATCH",
  "REDELIVERY",
  "REDELIVERY_WITH_NEXT_BATCH",
  // P7c (docs 17 §4.16 bước 74): giao bù của thẻ giao thiếu xuất kho riêng ngay khi giữ đủ hàng
  "MAKE_UP",
] as const;

/** Hộp thoại release theo `plan` (D58 §2.F): tiêu đề, kho, lý do khoá nút (`blockedBy`). */
export const ORDER_RELEASE_PLAN_LABELS = {
  titles: {
    BATCH: (seq: number | null) => (seq === null ? "Xuất kho đợt kế tiếp" : `Xuất kho đợt ${seq}`),
    REDELIVERY: (receipts: string) => `Xuất kho hàng giao lại, chuyến riêng (phiếu ${receipts})`,
    REDELIVERY_WITH_NEXT_BATCH: (seq: number | null, receipts: string) =>
      seq === null
        ? `Xuất kho đợt kế tiếp cùng hàng giao lại (phiếu ${receipts})`
        : `Xuất kho đợt ${seq} cùng hàng giao lại (phiếu ${receipts}); hàng hoàn lên xe chở đợt ${seq}`,
    MAKE_UP: (seq: number | null) =>
      seq === null
        ? "Xuất kho giao bù (thẻ giao thiếu), chuyến riêng"
        : `Xuất kho giao bù của đợt ${seq} (thẻ giao thiếu), chuyến riêng`,
  },
  /** P7c: đợt xuất kho kèm giao bù của các thẻ giao thiếu đi cùng đợt đó (`plan.makeUpCardIds`). */
  withMakeUps: (title: string, count: number) =>
    `${title}, kèm giao bù của ${count} thẻ giao thiếu`,
  makeUpWarehouseHint: "Giao bù xuất từ kho đã xuất đợt giao bị thiếu — chỉ xuất kho từ kho đó.",
  redeliveryWarehouseHint: "Hàng hoàn về kho này — chỉ xuất kho hàng giao lại từ kho đó.",
  planWarehouseUnknown: "Kho hàng hoàn về",
  blockedTitle: "Chưa xuất kho được",
  blockedBy: {
    DELIVERY_FAILURE_DECISION_PENDING:
      "Có lô hàng hoàn đang chờ nhập kho và Sales quyết định - chưa xuất được đợt sau.",
    DELIVERY_FAILURE_REDELIVERY_IN_FLIGHT:
      "Hàng giao lại đang trên đường - xuất đợt sau sau khi bàn giao.",
    DELIVERY_FAILURE_BATCH_IN_FLIGHT:
      "Một đợt giao của đơn đang trên đường đi - hàng giao lại bằng chuyến riêng chỉ được xuất kho sau khi đợt đó bàn giao đủ.",
    DELIVERY_BATCH_NOT_NEXT:
      "Đợt đi kèm không còn là đợt kế tiếp. Báo Sale rút quyết định và quyết lại.",
    SHORTFALL_MAKE_UP_IN_FLIGHT:
      "Giao bù của đơn đã xuất kho nhưng chưa bàn giao — xuất đợt sau sau khi giao bù được bàn giao.",
  } as Readonly<Record<string, string>>,
  blockedFallback: "Máy chủ báo chưa xuất kho được lúc này. Tải lại hộp thoại sau.",
  /** 409 ORDER_STOCK_NOT_HELD khi xuất hàng giao lại (§2.F): không giao lại một phần. */
  redeliveryStockNotHeld:
    "Chưa đủ hàng để release: hàng hoàn còn cách ly / thiếu, hoặc đợt đi kèm chưa giữ đủ hàng (hàng hoàn chờ ở khu xuất hàng được lấy thẳng khi release, không cần cất). Không giao lại một phần.",
  /** 409 CONFLICT khi xuất hàng giao lại từ kho khác. */
  redeliveryWrongWarehouse: (warehouse: string) =>
    `Hàng hoàn về kho ${warehouse}: release từ kho đó.`,
  /** 409 ORDER_INVALID_TRANSITION khi đơn đang giữ vì hàng hoàn. */
  heldForDecision: "Đơn đang bị giữ: Sale cần quyết định hết các ca hàng hoàn trước.",
} as const;

/** Lý do biết trước chưa release được (trạng thái đơn + thanh toán) — hiện thay cho nút, không chỉ ẩn nút. */
export const ORDER_RELEASE_BLOCKER_LABELS = {
  title: "Chưa ra lệnh xuất kho được",
  /** docs 07 BR-01, 15 BR-07, 17 BR-02: Pending Payment chờ thu đủ đợt ON_SIGNING trước khi ra lệnh xuất kho. */
  onSigningPending: "Đơn còn chờ thu đủ đợt khi ký — Kế toán kiểm tra và lập phiếu thu.",
  onSigningRule: "BR-07",
} as const;

/** Lý do máy chủ từ chối release — kèm mã quy tắc để quản lý kho đối chiếu docs. */
export const ORDER_RELEASE_REFUSAL_LABELS = {
  /** 409 ORDER_SHIPPING_WAREHOUSE_MISMATCH (docs 17 BR-22): mỗi đơn đúng một kho xuất, chỉ release ở kho đó. */
  warehouseMismatch:
    "Đơn này xuất từ kho khác — chọn đúng kho xuất của đơn (kho đang giữ hàng cho đơn).",
  warehouseMismatchRule: "BR-22",
  /**
   * 409 ORDER_STOCK_NOT_HELD (docs 17 §4.2 bước 3, 5): chỉ release khi hàng của đợt đã giữ đủ thùng ở kho xuất. D58: cả
   * hàng giao lại (hàng hoàn còn cách ly / thiếu; hàng chờ ở khu xuất hàng lấy thẳng khi release) — không giao lại một phần.
   */
  stockNotHeld:
    "Hàng của đơn chưa được giữ đủ thùng ở kho xuất (kể cả hàng hoàn giao lại còn cách ly / thiếu — hàng chờ ở khu xuất hàng được lấy thẳng khi release). Điều phối chọn kho xuất và giữ hàng trước, rồi mới ra lệnh xuất kho; hàng giao lại không giao một phần.",
  stockNotHeldRule: "BR-21",
  /** 409 DELIVERY_BATCH_NOT_NEXT (docs 17 BR-29): chỉ release đợt giao kế tiếp. */
  batchNotNext: "Đây không phải đợt giao kế tiếp của đơn — chỉ xuất kho được đợt kế tiếp.",
  batchRule: "BR-29",
  /** 409 DELIVERY_BATCH_ALL_RELEASED (docs 17 BR-29): mọi đợt giao của đơn đã release, không còn đợt nào để release. */
  batchAllReleased:
    "Mọi đợt giao của đơn này đã có lệnh xuất kho — không còn đợt nào để xuất kho nữa.",
  /** 404 DELIVERY_BATCH_NOT_FOUND: đợt không thuộc đơn này. */
  batchNotFound: "Đợt giao này không thuộc đơn. Dữ liệu đã được tải lại.",
  /** 409 ORDER_PRINT_GOODS_NOT_RECEIVED: dòng in cũ (mẫu + thiết kế) chưa nhập kho thì chưa release. */
  printGoodsNotReceived:
    "Đơn có dòng in theo thiết kế mà hàng in chưa nhập kho. Nhập kho hàng in rồi mới ra lệnh xuất kho.",
  printGoodsRule: "docs 07 / 11",
  /** 403 OUT_OF_DATA_SCOPE: người gọi chỉ release cho kho mình được gán (docs 17 BR-03). */
  outOfScope:
    "Kho này nằm ngoài phạm vi kho bạn phụ trách — chỉ quản lý kho của kho xuất mới ra lệnh xuất kho được.",
  outOfScopeRule: "BR-03",
  /** Đơn đã đổi trạng thái từ lúc mở màn (đã release, đang giữ, đã huỷ): dữ liệu được tải lại. */
  notReleasable:
    "Đơn không còn ở trạng thái được ra lệnh xuất kho (đã có lệnh xuất kho, đang tạm giữ hoặc đã huỷ). Dữ liệu đã được tải lại.",
  notReleasableRule: "BR-02",
  /** Tranh chấp đồng thời (BE `ErrorCode.isRetryable`, 409): giữ hộp thoại, không tự gửi lại. */
  optimisticLock:
    "Đơn vừa được người khác cập nhật. Dữ liệu đơn đã được tải lại — kiểm tra lại rồi bấm thử lại nếu vẫn cần.",
  lockTimeout: "Đơn đang được xử lý ở nơi khác. Đợi vài giây rồi bấm thử lại.",
  inProgress: "Yêu cầu vừa gửi vẫn đang được máy chủ xử lý. Đợi vài giây rồi bấm thử lại.",
  /** 422 từ `IdempotencyFilter`: key đã gắn với một yêu cầu khác — yêu cầu này CHƯA được thực hiện. */
  keyReused:
    "Yêu cầu chưa được gửi đi do trùng mã với yêu cầu trước. Kiểm tra lại rồi bấm gửi lần nữa.",
  warehouseField: "Chọn kho xuất hàng.",
} as const;

/** Thẻ "Xếp xe" của đơn đã release: chỗ cắm nút "Ước tính xếp xe" (SCRUM-287 F3) — trước đây nằm trong thẻ hình thức giao. */
export const ORDER_ESTIMATE_CARD_LABELS = {
  title: "Xếp xe",
} as const;
