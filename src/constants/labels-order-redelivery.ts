/**
 * Hàng hoàn không do lỗi hãng: giao lại / giao kèm đợt sau / chấm dứt (WF-05, D58; docs 17 §4.15 bước 61–67, §5.7).
 * BE `feat/wf05-rto-redelivery` (`3371e87ec`): `DeliveryFailureService`, `TripFee`. Enum lấy nguyên văn từ BE; giá trị lạ
 * (BE thêm sau) đọc dễ dãi ở schema, không có nhãn ở đây.
 */

/** Nguyên nhân thuộc về khách (BE `DeliveryFailureReason#customerAttributable`): chỉ ba lý do này mới thu phí giao lại. */
export const CUSTOMER_ATTRIBUTABLE_CAUSES = [
  "CUSTOMER_ABSENT",
  "REFUSED",
  "WRONG_ADDRESS",
] as const;

/** BE `RedeliveryMode`. */
export const REDELIVERY_MODES = ["OWN_TRIP", "WITH_NEXT_BATCH"] as const;

/** BE `DeliveryFailureCaseResponse.decisionOptions` (`DeliveryFailureService.view`). */
export const DELIVERY_FAILURE_DECISION_OPTIONS = [
  "OWN_TRIP",
  "WITH_NEXT_BATCH",
  "TERMINATE",
  "WITHDRAW",
] as const;

/** BE `TerminationBasis`. */
export const TERMINATION_BASES = ["AGREED", "NOTICE"] as const;

/** BE `TripFee` state (vòng 3). */
export const REDELIVERY_FEE_STATES = ["PENDING", "CHARGED", "DROPPED"] as const;

/** BE `RedeliveryFeeSuggestion.notPricedBecause`. */
export const FEE_NOT_PRICED_REASONS = [
  "NO_PRICED_VEHICLE",
  "TIMED_OUT",
  "NOTHING_ESTIMABLE",
] as const;

/** BE `RedeliveryFeeSuggestion.missing[].reason`. */
export const FEE_SUGGESTION_MISSING_REASONS = [
  "UNKNOWN_SKU",
  "NO_CARTON",
  "NO_CARTON_SIZE",
] as const;

/** Giới hạn ô nhập — BE `DeliveryFailureCaseRequests.Redelivery` / `Withdrawal`. */
export const REDELIVERY_LIMITS = {
  noteMax: 1000,
  /** `@Digits(integer = 15, fraction = 0)`. */
  feeMaxDigits: 15,
  /** Số dòng lịch sử gợi ý phí trong hộp thoại. */
  suggestionHistoryPageSize: 5,
} as const;

const MODE_NAMES = { OWN_TRIP: "Giao lại riêng", WITH_NEXT_BATCH: "Giao kèm đợt sau" } as const;

export const REDELIVERY_LABELS = {
  modes: MODE_NAMES,
  /** Cách giao lại trên ca đã quyết. */
  modeOnCase: {
    OWN_TRIP: "Chuyến riêng",
    WITH_NEXT_BATCH: (seq: number | null) => (seq === null ? "Kèm đợt sau" : `Kèm đợt ${seq}`),
  },
  /** Nút trên ca (`decisionOptions`). */
  actions: {
    OWN_TRIP: "Giao lại riêng",
    WITH_NEXT_BATCH: (seq: number) => `Giao kèm đợt ${seq}`,
    TERMINATE: "Chấm dứt phần chưa giao",
    WITHDRAW: "Rút quyết định giao lại",
    closeRecord: "Đóng bản ghi",
  },
  decide: {
    title: (mode: keyof typeof MODE_NAMES, orderNumber: string) =>
      `${MODE_NAMES[mode]} · ${orderNumber}`,
    description:
      "Giao lại hàng hoàn trên cùng đơn. Kho chỉ release sau khi đủ hàng; không giao lại một phần.",
    mode: "Cách giao lại",
    batch: "Đợt đi kèm",
    batchValue: (seq: number, window: string) => `Đợt ${seq}, cửa sổ ${window}`,
    cause: "Nguyên nhân thực tế",
    causeHint: (reason: string) => `Hãng báo: ${reason}. Sửa nếu nguyên nhân thật khác.`,
    note: "Ghi chú",
    notePlaceholder: "VD: Khách hẹn nhận lại tuần sau, đã gọi xác nhận địa chỉ",
    modeRequired: "Chọn cách giao lại.",
    causeRequired: "Chọn nguyên nhân thực tế.",
    noteRequired: "Nhập ghi chú (tối đa 1000 ký tự).",
    batchMissing: "Thiếu đợt đi kèm (hoặc giao riêng thì không được gửi đợt). Tải lại hộp thoại.",
    suggestionMismatch: "Gợi ý phí không khớp cách giao lại đã chọn. Bấm “Gợi ý phí” lại.",
    notInBatch: "Lô hàng này không thuộc đợt giao nào: chỉ giao lại bằng chuyến riêng.",
    customerCauseOnly:
      "Chỉ thu phí giao lại khi nguyên nhân là của khách (vắng, từ chối nhận, sai địa chỉ).",
    forbidden: "Bạn không có quyền quyết định giao lại.",
    submit: "Lưu quyết định",
    success: "Đã ghi quyết định giao lại",
    failedTitle: "Không ghi được quyết định giao lại",
    hintOwnTrip: "Đợt giao sau của đơn chỉ release được sau khi chuyến giao lại bàn giao xong.",
    hintWithNextBatch: (seq: number) =>
      `Hàng hoàn và đợt ${seq} release cùng lúc; hàng hoàn đi cùng kế hoạch xếp xe với đợt ${seq}, trên một xe đang chở đợt đó; hàng hoàn vẫn tính cho đợt của nó.`,
    hintFee:
      "Phí chỉ thu khi chuyến giao lại có kết quả. Rút quyết định trước khi kho release thì không thu gì.",
    /** Ca mới mở trên hàng của một chuyến giao lại trước (§4 "Chuyến giao lại lại hoàn về"). */
    hintPreviousFee: (fee: string) =>
      `Nguyên nhân bạn ghi sẽ quyết định có thu phí giao lại của chuyến trước (${fee}) hay không, khi ca này kết thúc.`,
  },
  fee: {
    label: "Phí giao lại (VND, chưa VAT)",
    hint: "0 = miễn phí. Bắt buộc nhập, kể cả 0.",
    lockedNotCustomer: "Lỗi không do khách: không thu phí giao lại.",
    lockedNoClause:
      "Hợp đồng ký trước khi có điều khoản giao thất bại: phí giao lại phải bằng 0; muốn thu thì lập phụ lục ký ngoài hệ thống.",
    required: "Nhập phí giao lại: số nguyên, 0 trở lên.",
    tooLong: "Phí giao lại tối đa 15 chữ số.",
  },
  suggestion: {
    button: "Gợi ý phí",
    pending: "Đang ước lượng…",
    use: "Dùng số này",
    amount: (amount: string) => `Gợi ý: ${amount} (chưa VAT)`,
    notPriced: {
      NO_PRICED_VEHICLE: "Chưa có loại xe nào có giá thuê tham khảo",
      TIMED_OUT: "Ước lượng quá thời gian, thử lại",
      NOTHING_ESTIMABLE: "Không thùng hoàn về nào đủ quy cách để ước lượng",
    },
    notPricedFallback: "Chưa tính được gợi ý",
    returnLegHint: "Gợi ý chưa gồm cước chiều về; cộng thêm nếu hãng đã tính.",
    details: "Chi tiết ước lượng",
    withReturnedGoods: "Có hàng hoàn",
    nextBatchAlone: "Đợt sau một mình",
    differenceHint: "Số gợi ý là chênh lệch giữa hai phương án.",
    load: (cartons: number, volume: string, weight: string) =>
      `${cartons} thùng · ${volume} m³ · ${weight} kg`,
    option: (vehicles: number, name: string, price: string) => `${vehicles} × ${name} · ${price}`,
    noOption: "Không có phương án xe",
    missingTitle: "SKU bị bỏ khỏi ước lượng",
    missing: {
      UNKNOWN_SKU: "SKU không có trong danh mục",
      NO_CARTON: "Chưa khai quy cách thùng",
      NO_CARTON_SIZE: "Thùng chưa có kích thước",
    },
    historyTitle: "Lịch sử gợi ý",
    historyEmpty: "Chưa có gợi ý nào cho ca này.",
    historyFailed: "Không tải được lịch sử gợi ý.",
    columns: {
      computedAt: "Lúc tính",
      computedBy: "Người tính",
      mode: "Cách giao",
      amount: "Số gợi ý",
    },
    failedTitle: "Không gợi ý được phí giao lại",
  },
  withdraw: {
    title: (orderNumber: string) => `Rút quyết định giao lại · ${orderNumber}`,
    description:
      "Ca quay lại chờ quyết định: xoá nguyên nhân, cách giao lại và phí; không thu gì. Đơn lại tạm giữ. Hạn khách trả lời KHÔNG tính lại nên ca có thể quá hạn ngay.",
    note: "Lý do rút",
    notePlaceholder: "VD: Khách đổi ý, muốn huỷ phần chưa giao",
    submit: "Rút quyết định",
    success: "Đã rút quyết định giao lại",
    failedTitle: "Không rút được quyết định",
    noteRequired: "Nhập lý do rút (tối đa 1000 ký tự).",
  },
  termination: {
    cause: "Nguyên nhân thực tế của ca này",
    basis: "Căn cứ chấm dứt",
    bases: {
      AGREED: "Khách đồng ý huỷ",
      NOTICE: "Chấm dứt bằng thông báo, khách không trả lời",
    },
    noticeLocked: (lastDay: string | null) =>
      lastDay
        ? `Chỉ được chấm dứt bằng thông báo khi hàng đã về và hết hạn trả lời (hết ngày ${lastDay}) trên mọi ca của đơn.`
        : "Chỉ được chấm dứt bằng thông báo khi hàng đã về và hết hạn trả lời trên mọi ca của đơn.",
    noticeNoteHint:
      "Gửi văn bản thông báo ngoài hệ thống trước, rồi ghi số và ngày văn bản vào ghi chú.",
    otherCauses: "Nguyên nhân của các ca khác còn mở",
    otherCausesHint: "Chấm dứt đóng mọi ca chưa đóng của đơn: chọn nguyên nhân cho từng ca.",
    otherCase: (receipt: string) => `Ca ${receipt}`,
    otherCaseInTransit: "Ca hàng đang về",
    scope:
      "Lệnh này đóng TOÀN BỘ phần chưa giao của đơn: hàng đang về, đợt sau chưa release, thùng đã dán nhãn cho đợt sau, chuyến giao lại đã release mà chưa bàn giao (hàng đã lấy vào hàng đợi trả về kệ). Đợt đã giao giữ nguyên.",
    feeSettlement:
      "Phí huỷ trừ vào tiền đã trả: thừa thì hoàn, thiếu thì thu. Số cuối xem ở quyết toán / khoản hoàn sau khi lưu.",
    causeRequired: "Chọn nguyên nhân thực tế của ca này.",
    basisRequired: "Chọn căn cứ chấm dứt.",
    otherCausesRequired: "Chọn nguyên nhân cho từng ca còn mở.",
    noticeTooEarly:
      "Chưa được chấm dứt bằng thông báo: hàng phải về kho và hết hạn khách trả lời trên mọi ca. Nếu khách đã đồng ý huỷ, chọn 'Khách đồng ý huỷ'.",
    nothingToClose: "Đơn không còn phần nào để đóng: không giữ phí huỷ.",
    /** Bản ghi `OPEN` lạc (đơn không còn nợ hàng của lô): chỉ đóng bản ghi đó. */
    recordTitle: (orderNumber: string) => `Đóng bản ghi hàng hoàn · ${orderNumber}`,
    recordDescription:
      "Đơn không còn nợ hàng của lô này. Lệnh chỉ đóng bản ghi, không đụng phần còn lại của đơn, không giữ phí.",
    recordSubmit: "Đóng bản ghi",
  },
} as const;

/** Khối ca trên trang đơn: trạng thái, hạn, hàng, phí (§2.B). */
export const DELIVERY_FAILURE_CASE_LABELS = {
  status: {
    awaitingReceipt: "Hàng đang về kho",
    awaitingDecision: "Chờ Sale quyết định",
    strayRecord: "Bản ghi hàng hoàn (đơn không còn nợ hàng)",
    redeliveryPending: "Đã quyết giao lại, chờ kho release",
    redelivering: "Đang giao lại",
    redelivered: "Đã giao lại",
    terminated: "Đã chấm dứt",
    recordedCarrierFault: "Ghi nhận hàng hoàn (lỗi hãng)",
    recorded: "Ghi nhận hàng hoàn",
  },
  overdue: "Quá hạn",
  noClause: "HĐ chưa có điều khoản",
  openedAt: "Hãng báo hoàn lúc",
  due: "Hạn khách trả lời",
  dueValue: (lastDay: string, days: number | null) =>
    days === null ? `hết ngày ${lastDay}` : `hết ngày ${lastDay} (${days} ngày)`,
  dueDefault: "(mặc định, hợp đồng không ghi)",
  warehouse: "Hàng về kho",
  goodsBackAt: (when: string) => `kho xác nhận lúc ${when}`,
  stock: "Hàng để giao lại",
  stockReady: "Đủ hàng, chờ Quản lý kho release",
  stockShort: (held: number, units: number) => `Chờ đủ hàng (đã giữ ${held}/${units})`,
  notStocked: (count: number) => `${count} thùng đã mở, không nhập lại tồn`,
  decidedCause: "Nguyên nhân Sale ghi",
  mode: "Cách giao lại",
  fee: "Phí giao lại",
  feeValue: (net: string, rate: number | null, total: string | null) =>
    rate === null || total === null ? `${net} (chưa VAT)` : `${net} + VAT ${rate}% = ${total}`,
  feeSuggested: (amount: string) => `gợi ý lúc quyết: ${amount}`,
  feeState: {
    PENDING: (total: string) =>
      `Phí giao lại ${total}: chờ kết quả chuyến giao lại (hoặc quyết định ca tiếp theo)`,
    CHARGED: (fee: string) => `Đã thu ${fee}`,
    DROPPED: "Không thu phí giao lại",
    droppedMayChange: "(có thể đổi khi ca tiếp theo được quyết)",
  },
  feeInstallment: "Xem khoản thu",
  refundOwed: (amount: string) =>
    `Khách đã trả ${amount} cho phí giao lại nay đã huỷ: Kế toán hoàn tay`,
  termination: "Chấm dứt",
  terminationFee: (fee: string, bearer: string) => `Phí huỷ ${fee} · ${bearer} chịu`,
  redelivered: (when: string) => `Đã giao lại lúc ${when}`,
  remainingOpen: (count: number) => `Còn ${count} ca chờ quyết`,
  returnRequest: "Đơn đang có yêu cầu trả hàng: xử lý yêu cầu trả trước.",
  missedRide:
    "Nếu ca này từng được quyết giao kèm đợt sau: đợt đó đã đi mà không mang theo hàng giao lại, nên quyết định bị rút tự động. Hãy quyết lại (chuyến riêng hoặc chấm dứt).",
  carrierFaultNote: "Khác (hãng báo hoàn)",
  /** Lịch giao: đợt có hàng hoàn đi kèm (§2.E mục 5). */
  riders: (receipts: string) => `Kèm hàng giao lại (phiếu ${receipts})`,
  /** "Đóng phần còn lại" bị BE từ chối khi còn ca chờ quyết / đang giao lại (§2.E mục 3). */
  remainderClosureBlocked:
    "Còn hàng hoàn chờ quyết định hoặc đang giao lại: muốn dừng phần còn lại thì dùng “Chấm dứt phần chưa giao” ở khối “Lô hàng hoàn về”.",
} as const;

/**
 * Mã lỗi BE mới của giao lại / gợi ý phí (`messages_vi.properties`, D58) → câu tiếng Việt cho người dùng (§2.C, §2.D).
 * Bổ sung cho `DELIVERY_FAILURE_ERROR_MESSAGES`; tách file để bảng cũ không phình.
 */
export const REDELIVERY_ERROR_MESSAGES = {
  DELIVERY_FAILURE_GOODS_NOT_RECEIVED:
    "Hàng hoàn của ca này đang trên đường về kho - chỉ giao lại sau khi kho xác nhận phiếu nhập hàng hoàn.",
  DELIVERY_FAILURE_NO_NEXT_BATCH:
    "Đơn không còn đợt giao sau đi kèm được (đã release hết, đợt trước còn đang đi, hoặc đợt sau xuất từ kho khác). Chọn giao lại bằng chuyến riêng.",
  DELIVERY_BATCH_NOT_NEXT:
    "Lịch giao vừa thay đổi: đợt bạn chọn không còn là đợt kế tiếp chưa release. Mở lại hộp thoại để chọn lại.",
  DELIVERY_FAILURE_FEE_NOT_IN_CONTRACT:
    "Hợp đồng của đơn không có điều khoản giao thất bại - phí giao lại phải bằng 0.",
  DELIVERY_FAILURE_DECISION_PENDING:
    "Có lô hàng hoàn đang chờ nhập kho và Sales quyết định - chưa xuất được đợt sau.",
  DELIVERY_FAILURE_REDELIVERY_IN_FLIGHT:
    "Hàng giao lại đang trên đường - xuất đợt sau sau khi bàn giao.",
  DELIVERY_FAILURE_BATCH_IN_FLIGHT:
    "Một đợt giao của đơn đang trên đường đi - hàng giao lại bằng chuyến riêng chỉ được xuất kho sau khi đợt đó bàn giao đủ.",
  DELIVERY_FAILURE_REDELIVERY_NOT_TOGETHER:
    "Hàng giao lại cùng đợt sau phải lên một xe đang chở đợt đó.",
  QUOTE_SHIPPING_ESTIMATE_NO_VEHICLE_TYPE: "Chưa có loại xe nào đang dùng để ước lượng.",
  QUOTE_SHIPPING_ESTIMATE_TOO_MANY_CARTONS: "Số thùng quá lớn để ước lượng một lần. Nhập phí tay.",
} as const;

/** Câu riêng của gợi ý phí khi mã trùng với hộp thoại quyết định nhưng nói khác (§2.D). */
export const FEE_SUGGESTION_ERROR_MESSAGES = {
  DELIVERY_FAILURE_GOODS_NOT_RECEIVED: "Hàng chưa về kho: chưa gợi ý phí được.",
  DELIVERY_FAILURE_INVALID_TRANSITION: "Ca không còn chờ quyết định. Dữ liệu đã được tải lại.",
  DELIVERY_FAILURE_NO_NEXT_BATCH: "Không còn đợt sau để đi kèm; gợi ý cho chuyến riêng.",
  DELIVERY_BATCH_NOT_NEXT: "Đợt đi kèm đã thay đổi; tải lại hộp thoại.",
  DELIVERY_FAILURE_CASE_NOT_FOUND: "Không tìm thấy hồ sơ.",
} as const;

/**
 * Kế toán: phí giao lại phải hoàn tay (D58 §2.L, BE `GET /orders/delivery-failures/refunds-owed`). Khoản `FAILED_TRIP_FEE`
 * bị huỷ sau khi khách đã trả → số đã trả vào `redeliveryFeeRefundOwed`; KHÔNG nằm trong khoản hoàn của đơn. BE chưa có
 * lệnh ghi "đã hoàn" (§6.13) — màn chỉ đọc.
 */
export const REDELIVERY_REFUND_LABELS = {
  navLabel: "Phí giao lại phải hoàn",
  title: "Phí giao lại phải hoàn tay",
  note: "Khoản phí giao lại đã bị huỷ sau khi khách trả. Chuyển hoàn ngoài hệ thống. Khoản đã huỷ xem ở Khoản thu (số đã trả). Chưa có bước ghi nhận “đã hoàn”: ca vẫn nằm trong danh sách sau khi chuyển tiền.",
  search: "Tìm mã đơn, khách, phiếu nhập hàng hoàn…",
  columns: {
    order: "Đơn hàng",
    customer: "Khách",
    receipt: "Phiếu nhập hàng hoàn",
    feeTotal: "Phí đã nhập",
    feeState: "Trạng thái phí",
    refundOwed: "Số phải hoàn",
    cancelledAt: "Huỷ phí lúc",
  },
  feeStates: { PENDING: "Chờ kết quả", CHARGED: "Đã thu", DROPPED: "Đã bỏ" },
  empty: {
    title: "Không có phí giao lại phải hoàn",
    description: "Khi khoản phí giao lại đã trả bị huỷ, ca sẽ hiện ở đây để Kế toán hoàn tay.",
  },
  noMatch: "Không có ca nào khớp từ khoá.",
  caption: (count: number) => `${count} ca phải hoàn, mới nhất trước`,
  filteredCaption: (shown: number, total: number) => `${shown} / ${total} ca khớp từ khoá`,
  searchChip: "Tìm kiếm chính",
  loadFailed: "Không tải được danh sách phí giao lại phải hoàn.",
  /** BE `limit` mặc định 50, tối đa 200. */
  limit: 200,
} as const;
