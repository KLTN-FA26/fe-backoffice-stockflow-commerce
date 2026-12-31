/**
 * Hàng hoàn không do lỗi bên vận chuyển: giao lại / giao kèm đợt sau / chấm dứt (WF-05, D58; docs 17 §4.15 bước 61–67, §5.7).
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

/** Giới hạn ô nhập — BE `DeliveryFailureCaseRequests.Redelivery` / `Withdrawal`. */
export const REDELIVERY_LIMITS = {
  noteMax: 1000,
  /** `@Digits(integer = 15, fraction = 0)`. */
  feeMaxDigits: 15,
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
      "Giao lại hàng hoàn trên cùng đơn. Kho chỉ xuất sau khi đủ hàng; không giao lại một phần.",
    mode: "Cách giao lại",
    batch: "Đợt đi kèm",
    batchValue: (seq: number, window: string) => `Đợt ${seq}, hạn giao ${window}`,
    cause: "Nguyên nhân thực tế",
    causeHint: (reason: string) => `Bên vận chuyển báo: ${reason}. Sửa nếu nguyên nhân thật khác.`,
    note: "Ghi chú",
    notePlaceholder: "VD: Khách hẹn nhận lại tuần sau, đã gọi xác nhận địa chỉ",
    modeRequired: "Chọn cách giao lại.",
    causeRequired: "Chọn nguyên nhân thực tế.",
    noteRequired: "Nhập ghi chú (tối đa 1000 ký tự).",
    batchMissing: "Thiếu đợt đi kèm (hoặc giao riêng thì không được gửi đợt). Tải lại hộp thoại.",
    notInBatch: "Lô hàng này không thuộc đợt giao nào: chỉ giao lại bằng chuyến riêng.",
    customerCauseOnly:
      "Chỉ thu phí giao lại khi nguyên nhân là của khách (vắng, từ chối nhận, sai địa chỉ).",
    forbidden: "Bạn không có quyền quyết định giao lại.",
    submit: "Lưu quyết định",
    success: "Đã ghi quyết định giao lại",
    failedTitle: "Không ghi được quyết định giao lại",
    hintOwnTrip: "Đợt giao sau của đơn chỉ xuất kho được sau khi chuyến giao lại bàn giao xong.",
    hintWithNextBatch: (seq: number) =>
      `Hàng hoàn và đợt ${seq} xuất kho cùng lúc; hàng hoàn đi cùng kế hoạch xếp xe với đợt ${seq}, trên một xe đang chở đợt đó; hàng hoàn vẫn tính cho đợt của nó.`,
    hintFee:
      "Phí chỉ thu khi chuyến giao lại có kết quả. Rút quyết định trước khi kho xuất thì không thu gì.",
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
      "Lệnh này đóng TOÀN BỘ phần chưa giao của đơn: hàng đang về, đợt sau chưa xuất kho, thùng đã dán nhãn cho đợt sau, chuyến giao lại đã xuất kho mà chưa bàn giao (hàng đã lấy vào hàng đợi trả về kệ). Đợt đã giao giữ nguyên.",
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
    redeliveryPending: "Đã quyết giao lại, chờ kho xuất",
    redelivering: "Đang giao lại",
    redelivered: "Đã giao lại",
    terminated: "Đã chấm dứt",
    recordedCarrierFault: "Ghi nhận hàng hoàn (lỗi bên vận chuyển)",
    recorded: "Ghi nhận hàng hoàn",
  },
  overdue: "Quá hạn",
  noClause: "HĐ chưa có điều khoản",
  openedAt: "Bên vận chuyển báo hoàn lúc",
  due: "Hạn khách trả lời",
  dueValue: (lastDay: string, days: number | null) =>
    days === null ? `hết ngày ${lastDay}` : `hết ngày ${lastDay} (${days} ngày)`,
  dueDefault: "(mặc định, hợp đồng không ghi)",
  warehouse: "Hàng về kho",
  goodsBackAt: (when: string) => `kho xác nhận lúc ${when}`,
  stock: "Hàng để giao lại",
  stockReady: "Đủ hàng, chờ Quản lý kho xuất kho",
  stockShort: (held: number, units: number) => `Chờ đủ hàng (đã giữ ${held}/${units})`,
  notStocked: (count: number) => `${count} thùng đã mở, không nhập lại tồn`,
  quarantined: (count: number) => `${count} thùng hư đã vào khu cách ly`,
  decidedCause: "Nguyên nhân Sale ghi",
  mode: "Cách giao lại",
  fee: "Phí giao lại",
  feeValue: (net: string, rate: number | null, total: string | null) =>
    rate === null || total === null ? `${net} (chưa VAT)` : `${net} + VAT ${rate}% = ${total}`,
  feeState: {
    PENDING: (total: string) =>
      `Phí giao lại ${total}: chờ kết quả chuyến giao lại (hoặc quyết định ca tiếp theo)`,
    CHARGED: (fee: string) => `Đã thu ${fee}`,
    DROPPED: "Không thu phí giao lại",
    droppedMayChange: "(có thể đổi khi ca tiếp theo được quyết)",
  },
  feeInstallment: "Xem khoản thu",
  refundOwed: (amount: string) =>
    `Khách đã trả ${amount} cho phí giao lại nay đã huỷ: chờ Kế toán hoàn`,
  termination: "Chấm dứt",
  terminationFee: (fee: string, bearer: string) => `Phí huỷ ${fee} · ${bearer} chịu`,
  redelivered: (when: string) => `Đã giao lại lúc ${when}`,
  remainingOpen: (count: number) => `Còn ${count} ca chờ quyết`,
  returnRequest: "Đơn đang có yêu cầu trả hàng: xử lý yêu cầu trả trước.",
  missedRide:
    "Nếu ca này từng được quyết giao kèm đợt sau: đợt đó đã đi mà không mang theo hàng giao lại, nên quyết định bị rút tự động. Hãy quyết lại (chuyến riêng hoặc chấm dứt).",
  carrierFaultNote: "Khác (bên vận chuyển báo hoàn)",
  /** Lịch giao: đợt có hàng hoàn đi kèm (§2.E mục 5). */
  riders: (receipts: string) => `Kèm hàng giao lại (phiếu ${receipts})`,
  /** "Đóng phần còn lại" bị chặn khi đơn còn ca giao thất bại chưa đóng (docs 17 §4.15 bước 67). */
  remainderClosureBlocked:
    "Đơn còn ca giao thất bại chưa đóng: lỗi do khách thì ghi quyết định “Chấm dứt” trên ca ở khối “Ca giao thất bại”; lỗi do bên bán thì giao lại.",
} as const;

/**
 * Mã lỗi BE mới của giao lại (`messages_vi.properties`, D58) → câu tiếng Việt cho người dùng (§2.C).
 * Bổ sung cho `DELIVERY_FAILURE_ERROR_MESSAGES`; tách file để bảng cũ không phình.
 */
export const REDELIVERY_ERROR_MESSAGES = {
  DELIVERY_FAILURE_GOODS_NOT_RECEIVED:
    "Hàng hoàn của ca này đang trên đường về kho. Chỉ giao lại sau khi kho xác nhận phiếu nhập hàng hoàn.",
  DELIVERY_FAILURE_NO_NEXT_BATCH:
    "Đơn không còn đợt giao sau đi kèm được (đã xuất kho hết, đợt trước còn đang đi, hoặc đợt sau xuất từ kho khác). Chọn giao lại bằng chuyến riêng.",
  DELIVERY_BATCH_NOT_NEXT:
    "Lịch giao vừa thay đổi: đợt bạn chọn không còn là đợt kế tiếp chưa xuất kho. Mở lại hộp thoại để chọn lại.",
  DELIVERY_FAILURE_FEE_NOT_IN_CONTRACT:
    "Hợp đồng của đơn không có điều khoản giao thất bại nên phí giao lại phải bằng 0.",
  DELIVERY_FAILURE_DECISION_PENDING:
    "Có lô hàng hoàn đang chờ nhập kho và Sale quyết định, chưa xuất được đợt sau.",
  DELIVERY_FAILURE_REDELIVERY_IN_FLIGHT:
    "Hàng giao lại đang trên đường, bàn giao xong mới xuất đợt sau.",
  DELIVERY_FAILURE_BATCH_IN_FLIGHT:
    "Một đợt giao của đơn đang trên đường đi, hàng giao lại bằng chuyến riêng chỉ được xuất kho sau khi đợt đó bàn giao đủ.",
  DELIVERY_FAILURE_REDELIVERY_NOT_TOGETHER:
    "Hàng giao lại cùng đợt sau phải lên một xe đang chở đợt đó.",
} as const;

/**
 * Accounting: redelivery fees to give back (D58 §2.L, BE `GET /orders/delivery-failures/refunds-owed`). A `FAILED_TRIP_FEE`
 * item cancelled after the customer paid it leaves the amount in `redeliveryFeeRefundOwed`; it is NOT part of the order's
 * refund. Recording it (`POST …/redelivery-fee-refunds`) takes the whole amount at once, and the case leaves the list.
 */
export const REDELIVERY_REFUND_LABELS = {
  navLabel: "Phí giao lại phải hoàn",
  title: "Phí giao lại phải hoàn",
  note: "Chuyển khoản làm ngoài hệ thống, chuyển xong thì ghi vào đây.",
  search: "Tìm theo mã đơn, khách hoặc phiếu nhập hàng hoàn",
  columns: {
    order: "Đơn hàng",
    customer: "Khách hàng",
    receipt: "Phiếu nhập hàng hoàn",
    feeTotal: "Phí đã nhập",
    feeState: "Trạng thái phí",
    refundOwed: "Số phải hoàn",
    cancelledAt: "Huỷ phí lúc",
    actions: "Thao tác",
  },
  /** The field names are those of the refund of an order (`PAYMENT_LABELS.recordRefundDialog`): one act, one wording. */
  dialog: {
    description: "Nhập sau khi đã chuyển khoản cho khách. Ghi xong, khoản này rời danh sách.",
    amount: "Số tiền hoàn",
  },
  success: (amount: string) => `Đã ghi hoàn ${amount}.`,
  failedTitle: "Chưa ghi được khoản hoàn",
  validation: {
    dayRequired: "Chọn ngày chuyển",
    dayNotFuture: "Ngày chuyển không được ở tương lai",
    dayBeforeTrip: (day: string) => `Ngày chuyển không được trước ngày giao lại ${day}`,
    dayInvalid: "Ngày chuyển phải từ ngày giao lại đến hôm nay",
    referenceRequired: "Nhập mã tham chiếu sao kê",
    referenceTooLong: "Mã tham chiếu tối đa 100 ký tự",
    noteTooLong: "Ghi chú tối đa 1000 ký tự",
    checkFields: "Kiểm tra lại các ô đã nhập.",
  },
  /** The BE takes the whole amount owed or nothing: another figure means someone has just recorded it. */
  amountChanged: "Khoản này vừa được ghi hoàn hoặc đã đổi số tiền. Danh sách đã tải lại.",
  forbidden: "Bạn không có quyền ghi hoàn tiền.",
  feeStates: { PENDING: "Chờ kết quả", CHARGED: "Đã thu", DROPPED: "Đã bỏ" },
  empty: {
    title: "Không có phí giao lại phải hoàn",
    description: "Sẽ có khi khoản phí giao lại khách đã trả bị huỷ.",
  },
  noMatch: "Không có khoản nào khớp từ khoá.",
  caption: (count: number) => `Hiển thị ${count} / ${count}`,
  filteredCaption: (shown: number, total: number) => `Hiển thị ${shown} / ${total}`,
  searchChip: "Tìm kiếm chính",
  loadFailed: "Không tải được danh sách phí giao lại phải hoàn.",
  /** BE `limit` mặc định 50, tối đa 200. */
  limit: 200,
} as const;
