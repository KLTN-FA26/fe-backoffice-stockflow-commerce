/**
 * Nhãn màn sản xuất (kltn-docs 17 §4.3, §4.12, §5.3): đơn vị sản xuất, Đơn sản xuất, vòng mẫu in, lịch sản xuất,
 * cảnh báo trễ. Tách khỏi `labels.ts` cho gọn; component đọc qua `PRODUCTION_LABELS`.
 */

import { PRODUCTION_LIMITS as LIMITS } from "./production";

import type {
  DelayAlertType,
  ProducerChannel,
  ProducerStatus,
  ReprintReason,
  SampleRoundResult,
} from "./production";

const errorCopy = (pageTitle: string, noun: string) => ({
  pageTitle,
  notFoundTitle: `Không tìm thấy ${noun}`,
  notFoundDescription: `${noun[0]?.toUpperCase()}${noun.slice(1)} không tồn tại hoặc nằm ngoài phạm vi được giao.`,
  forbiddenDescription: `Tài khoản chưa có quyền xem ${noun}.`,
  noReadDescription: `Tài khoản chưa có quyền xem ${noun}. Liên hệ quản trị để được cấp quyền.`,
});

export const PRODUCER_CHANNEL_LABELS = {
  EMAIL: "Email (hệ thống gửi)",
  PDF: "Phiếu PDF (tự giao)",
} as const satisfies Record<ProducerChannel, string>;

export const PRODUCER_STATUS_LABELS = {
  ACTIVE: "Đang dùng",
  INACTIVE: "Ngừng dùng",
} as const satisfies Record<ProducerStatus, string>;

export const REPRINT_REASON_LABELS = {
  PRINT_DEFECT: "Lỗi in của đơn vị sản xuất",
  CUSTOMER_CHANGE: "Khách đổi ý",
} as const satisfies Record<ReprintReason, string>;

export const SAMPLE_ROUND_RESULT_LABELS = {
  APPROVED: "Khách đã duyệt",
  REPRINT_REQUESTED: "Khách yêu cầu in lại",
} as const satisfies Record<SampleRoundResult, string>;

/** Docs 17 §4.12 bước 48 — tên cảnh báo hiển thị và câu giải thích ngắn. */
export const DELAY_ALERT_LABELS = {
  AT_RISK: "Nguy cơ trễ",
  PRODUCTION_LATE: "Sản xuất trễ",
  PO_NEEDED: "Cần lập đơn sản xuất",
  DELIVERY_LATE: "Đợt giao trễ",
} as const satisfies Record<DelayAlertType, string>;

export const DELAY_ALERT_DESCRIPTIONS = {
  AT_RISK: "Ngày hoàn thành dự kiến muộn hơn ngày cần hàng.",
  PRODUCTION_LATE: "Đã qua ngày cần hàng mà đơn sản xuất chưa nhập kho đủ.",
  PO_NEEDED:
    "Đợt giao còn thiếu thùng chưa có đơn sản xuất phủ, sắp tới cửa sổ giao trong thời gian sản xuất chuẩn.",
  DELIVERY_LATE: "Đã qua ngày kết thúc cửa sổ giao mà đợt chưa bàn giao hết.",
} as const satisfies Record<DelayAlertType, string>;

export const PRODUCTION_LABELS = {
  navGroup: "Sản xuất",
  producer: {
    pageTitle: "Đơn vị sản xuất",
    searchPlaceholder: "Tìm theo mã hoặc tên đơn vị sản xuất",
    create: "Thêm đơn vị sản xuất",
    noun: "đơn vị sản xuất",
    all: "Tất cả",
    statusFilter: "Trạng thái",
    summarySearch: "Tìm kiếm chính",
    emptyTitle: "Chưa có đơn vị sản xuất",
    emptyDescription: "Thêm xưởng hoặc đối tác in để lập đơn sản xuất cho phần thiếu của đơn bán.",
    errorCopy: errorCopy("Đơn vị sản xuất", "đơn vị sản xuất"),
    column: {
      code: "Mã",
      name: "Tên",
      channel: "Kênh nhận đơn",
      contact: "Liên hệ",
      leadDays: "Thời gian SX chuẩn",
      status: "Trạng thái",
      actions: "Thao tác",
    },
    days: (n: number) => `${n} ngày`,
    edit: "Sửa",
    form: {
      createTitle: "Thêm đơn vị sản xuất",
      editTitle: "Sửa đơn vị sản xuất",
      createDescription:
        "Kênh Email: hệ thống tự gửi phiếu khi Điều phối sản xuất gửi đơn sản xuất. Kênh PDF: Điều phối sản xuất tự giao phiếu.",
      editDescription:
        "Mã không đổi được. Ngừng dùng thì đơn vị không nhận đơn sản xuất mới; đơn đang mở vẫn chạy tiếp.",
      submitCreate: "Thêm",
      submitEdit: "Lưu",
      code: "Mã",
      codeHint: `${LIMITS.producerCodeMin}–${LIMITS.producerCodeMax} ký tự chữ, số, '-' hoặc '_'; tự viết hoa`,
      name: "Tên",
      channel: "Kênh nhận đơn",
      email: "Email nhận đơn",
      emailHint: "Bắt buộc khi kênh là Email",
      contactName: "Người liên hệ",
      contactPhone: "Số điện thoại",
      leadDays: "Thời gian sản xuất chuẩn (ngày)",
      leadDaysHint: `Từ khi gửi đơn tới khi hàng về kho; bỏ trống = ${LIMITS.leadDaysDefault} ngày. Dùng cho cảnh báo "Cần lập đơn sản xuất".`,
      note: "Ghi chú",
      status: "Trạng thái",
    },
    validation: {
      codeRequired: "Nhập mã đơn vị sản xuất",
      codeFormat: `Mã ${LIMITS.producerCodeMin}–${LIMITS.producerCodeMax} ký tự, bắt đầu bằng chữ hoặc số, chỉ gồm chữ, số, '-' hoặc '_'`,
      nameRequired: "Nhập tên đơn vị sản xuất",
      nameMax: `Tên tối đa ${LIMITS.producerNameMax} ký tự`,
      contactNameMax: `Tối đa ${LIMITS.contactNameMax} ký tự`,
      contactPhoneMax: `Tối đa ${LIMITS.contactPhoneMax} ký tự`,
      emailRequired: "Kênh Email cần địa chỉ email nhận đơn",
      emailFormat: "Email không hợp lệ",
      emailMax: `Email tối đa ${LIMITS.emailMax} ký tự`,
      leadDaysRange: `Thời gian sản xuất chuẩn từ ${LIMITS.leadDaysMin} đến ${LIMITS.leadDaysMax} ngày`,
      noteMax: `Ghi chú tối đa ${LIMITS.textMax} ký tự`,
    },
  },
  order: {
    pageTitle: "Đơn sản xuất",
    noun: "Đơn sản xuất",
    searchPlaceholder: "Tìm trong trang theo mã đơn sản xuất hoặc SKU",
    drawUp: "Lập đơn sản xuất",
    // Link từ chi tiết đơn bán (chữ thường: "đơn sản xuất" là danh từ chung trong câu, như các nhãn S11-10)
    drawUpFromOrder: "Lập đơn sản xuất",
    all: "Tất cả",
    statusFilter: "Trạng thái",
    producerFilter: "Đơn vị sản xuất",
    warehouseFilter: "Kho nhận",
    /** Chip lọc theo id khi không đọc được danh mục và chưa có dòng nào mang tên — không hiện mảnh UUID (#286). */
    pickedFilter: "Đã chọn",
    summarySearch: "Tìm trong trang",
    viewDetail: "Xem chi tiết",
    rowActions: (code: string) => `Thao tác — ${code}`,
    actions: "Thao tác",
    emptyTitle: "Chưa có đơn sản xuất",
    emptyDescription: "Đơn sản xuất được lập từ đợt giao còn thiếu của đơn bán đã ký hợp đồng.",
    errorCopy: errorCopy("Đơn sản xuất", "Đơn sản xuất"),
    column: {
      code: "Mã",
      producer: "Đơn vị sản xuất",
      warehouse: "Kho nhận",
      needBy: "Ngày cần hàng",
      expected: "Dự kiến xong",
      cartons: "Đã nhập / thùng",
      sample: "Duyệt mẫu",
      status: "Trạng thái",
    },
    sampleRequired: "Cần duyệt mẫu",
    sampleNotRequired: "Không",
  },
  detail: {
    general: "Thông tin chung",
    salesOrder: "Đơn bán",
    deliveryBatch: "Đợt giao",
    customer: "Khách hàng",
    producer: "Đơn vị sản xuất",
    warehouse: "Kho nhận",
    needBy: "Ngày cần hàng",
    expected: "Ngày hoàn thành dự kiến",
    sample: "Duyệt mẫu in",
    sampleOn: "Cần khách duyệt mẫu in",
    sampleOff: "Không cần duyệt mẫu",
    sampleDefaultHint: "Mặc định bật vì đơn có SKU sản xuất lần đầu",
    waiverReason: "Lý do tắt duyệt mẫu",
    note: "Ghi chú",
    drawnUpBy: "Người lập",
    sentBy: "Người gửi",
    // Đơn gửi trước 2026-11-20 còn bước duyệt (docs 17 BR-23 chốt lại) — chỉ hiện khi BE trả
    approvedBy: "Người duyệt (trước 2026-11-20)",
    submittedAt: "Gửi duyệt lúc",
    approvedAt: "Duyệt lúc",
    sentAt: "Gửi đơn vị sản xuất lúc",
    acceptanceNote: "Ghi chú khi nhận đơn",
    productionStartedAt: "Bắt đầu sản xuất lúc",
    returnedReason: "Lý do về nháp (trước 2026-11-20)",
    cancellationReason: "Lý do huỷ",
    closingReason: "Lý do đóng",
    lines: "Dòng sản xuất",
    lineColumns: {
      sku: "SKU",
      cartons: "Số thùng",
      unitsPerCarton: "Cái / thùng",
      totalUnits: "Tổng cái",
      packing: "Yêu cầu đóng gói / dán nhãn",
      received: "Đã nhập",
    },
    history: "Lịch sử trạng thái",
    historyEmpty: "Chưa có lịch sử.",
    system: "Hệ thống",
    you: "Bạn",
    userShort: (id: string) => `NV ${id.slice(0, 8)}`,
    youNamed: (name: string) => `${name} (bạn)`,
    // Đơn cũ / tài khoản không còn: không hiện mã nhân viên
    unknownUser: "Nhân viên",
    salesOrderFallback: "Đơn bán",
    capacityTitle: "Cảnh báo sức chứa kho nhận",
    capacityProjected: (code: string) =>
      `Thể tích đơn sản xuất vượt còn trống dự kiến của kho ${code}.`,
    capacityIfAllApproved: (code: string) =>
      `Nếu gửi hết các đơn sản xuất nháp khác về kho ${code}, kho không còn đủ chỗ.`,
    capacityShortfall: (m3: string) => `Thiếu khoảng ${m3} m³.`,
    capacityNotBlocking: "Chỉ là cảnh báo — không chặn gửi.",
    capacityFigures: "Thể tích đơn / còn trống dự kiến / còn trống nếu gửi hết đơn nháp",
    loadingRefs: "Đang tải…",
  },
  dispatch: {
    title: "Gửi cho đơn vị sản xuất",
    channel: "Kênh",
    slip: "Phiếu đơn sản xuất (PDF)",
    slipMissing: "Chưa có phiếu — phiếu được xuất khi gửi đơn sản xuất.",
    downloadSlip: "Tải phiếu",
    downloading: "Đang lấy link…",
    messages: "Lịch sử gửi mail",
    messagesEmpty: "Chưa có mail nào.",
    resend: "Gửi lại mail",
    resendConfirm: "Gửi lại mail cho đơn vị sản xuất?",
    resendDescription:
      "Hệ thống gửi lại thư mới nhất (đơn hoặc thông báo mẫu đã duyệt) kèm link tải mới. Chỉ dùng khi thư trước gửi lỗi, địa chỉ vừa sửa hoặc link đã hết hạn.",
    message: {
      production_order_sent: "Gửi đơn sản xuất",
      production_order_sample_approved: "Mẫu in đã duyệt",
      production_order_stopped: "Dừng sản xuất",
    } as Readonly<Record<string, string>>,
    /** BE notification `DeliveryStatus` của một lần gửi mail. */
    deliveryStatus: {
      PENDING: "Đang gửi",
      SENT: "Đã gửi",
      FAILED: "Gửi lỗi",
      SKIPPED: "Không gửi",
    } as Readonly<Record<string, string>>,
    attempt: (n: number, generation: number) =>
      generation > 0 ? `Lần ${n} · gửi lại #${generation}` : `Lần ${n}`,
    pdfChannelHint: "Kênh PDF: tải phiếu và tự giao cho đơn vị sản xuất.",
    // Thư gửi đơn vị sản xuất lỗi — cảnh báo ngay cạnh trạng thái (BE#477: đơn vẫn ghi "Đã gửi")
    mailFailed:
      "Thư gửi đơn vị sản xuất bị lỗi nên đơn vị chưa nhận được. Bấm Gửi lại mail ở mục Gửi cho đơn vị sản xuất.",
  },
  actions: {
    title: "Trạng thái & thao tác",
    edit: "Sửa nháp",
    send: "Gửi cho đơn vị sản xuất",
    accept: "Ghi nhận nhận đơn",
    changeExpected: "Đổi ngày dự kiến",
    startProduction: "Bắt đầu sản xuất",
    createReceipt: "Lập phiếu nhập",
    cancel: "Huỷ đơn",
    close: "Đóng đơn",
    sampleBlocksStart:
      "Đơn cần duyệt mẫu in: chỉ sang Đang sản xuất khi khách duyệt mẫu. Tải mẫu vòng 1 ở mục Vòng mẫu in.",
  },
  dialogs: {
    sendTitle: "Gửi đơn sản xuất cho đơn vị sản xuất?",
    sendDescription: "Chỉ gửi khi đã thoả thuận với đơn vị sản xuất.",
    // Ba ý ngắn thay đoạn văn dài (R7): việc hệ thống làm, ai được báo, không rút lại được
    sendSteps: [
      "Hệ thống kiểm file in, tạo phiếu PDF và gửi cho đơn vị qua kênh của đơn vị.",
      "Đơn bán chuyển sang Chờ hàng; Quản lý kho nhận và Quản lý kinh doanh nhận thông báo.",
      "Gửi rồi không rút lại được — đơn vị rút lui thì huỷ và lập đơn mới.",
    ],
    // Lỗi kho tệp khi gửi: nói đơn còn Nháp, việc tiếp theo và ai xử lý (không nói "Kho lưu trữ tệp đang lỗi")
    sendStorageError:
      "Chưa lưu được phiếu đơn sản xuất nên chưa gửi. Đơn vẫn là Nháp, chưa mất gì. Bấm Thử lại; nếu vẫn lỗi, báo Quản trị hệ thống.",
    retry: "Thử lại",
    cancelTitle: "Huỷ đơn sản xuất",
    cancelDescription:
      "Chỉ huỷ được khi chưa in hàng loạt. Đơn đã gửi thì hệ thống báo đơn vị sản xuất dừng.",
    cancelReason: "Lý do huỷ",
    closeTitle: "Đóng đơn sản xuất",
    closeDescription:
      "Đóng khi đơn vị sản xuất dừng hẳn hoặc không giao nốt. Phần còn thiếu của đợt giao sẽ cần đơn sản xuất mới.",
    closeReason: "Lý do đóng",
    acceptTitle: "Ghi nhận đơn vị sản xuất đã nhận đơn",
    acceptDescription:
      "Nhập ngày hoàn thành dự kiến đơn vị sản xuất báo. Ngày này muộn hơn ngày cần hàng sẽ sinh cảnh báo Nguy cơ trễ.",
    acceptNote: "Ghi chú",
    acceptNoteHint: "Tuỳ chọn — ai xác nhận, qua kênh nào. Ghi một lần, không sửa được.",
    acceptNotePlaceholder: "VD: anh Hùng xác nhận qua Zalo",
    expectedTitle: "Đổi ngày hoàn thành dự kiến",
    expectedDescription: "Ghi ngày mới đơn vị sản xuất báo. Không được ở quá khứ.",
    startTitle: "Bắt đầu sản xuất hàng loạt",
    startDescription:
      "Đơn không cần duyệt mẫu in: ghi nhận đơn vị sản xuất bắt đầu in hàng loạt. Có thể cập nhật ngày dự kiến (bỏ trống = giữ ngày đã ghi).",
    expectedDate: "Ngày hoàn thành dự kiến",
    expectedRequired: "Chọn ngày hoàn thành dự kiến",
    expectedPast: "Ngày dự kiến không được ở quá khứ",
    // Nút ngày nhanh + lý do nút Xác nhận đang khoá (R7)
    quickLabel: "Chọn nhanh ngày",
    quickNeedBy: "Bằng ngày cần hàng",
    quickDays: (days: number) => `Sau ${days} ngày`,
    expectedMissing: "Cần chọn ngày hoàn thành dự kiến mới xác nhận được.",
    later: (needBy: string) => `Muộn hơn ngày cần hàng ${needBy} — sẽ có cảnh báo Nguy cơ trễ.`,
    confirm: "Xác nhận",
  },
  edit: {
    title: "Sửa đơn sản xuất nháp",
    description:
      "Đổi đơn vị sản xuất, ngày cần hàng, cờ duyệt mẫu và số thùng từng dòng. Số thùng không vượt phần đợt giao còn thiếu.",
    submit: "Lưu nháp",
    producer: "Đơn vị sản xuất",
    producerPlaceholder: "Chọn đơn vị sản xuất đang dùng",
    needBy: "Ngày cần hàng",
    needByHint: "Mặc định = ngày bắt đầu cửa sổ giao",
    note: "Ghi chú",
    sample: "Cần khách duyệt mẫu in",
    waiverReason: "Lý do tắt duyệt mẫu",
    waiverHint: "Bắt buộc vì đơn có SKU sản xuất lần đầu",
    cartons: "Số thùng",
    packing: "Yêu cầu đóng gói / dán nhãn",
    validation: {
      producerRequired: "Chọn đơn vị sản xuất",
      needByRequired: "Chọn ngày cần hàng",
      cartonsMin: "Số thùng nguyên, ít nhất 1",
      textMax: `Tối đa ${LIMITS.textMax} ký tự`,
      waiverRequired: "Nhập lý do tắt duyệt mẫu in",
      exceedsShortage: "Vượt phần còn thiếu của đợt giao",
    },
  },
  drawUp: {
    title: "Đợt giao còn thiếu",
    empty: "Không có đợt giao nào còn thiếu.",
    truncated: "Danh sách đã bị cắt ở giới hạn — thu hẹp bộ lọc để xem phần còn lại.",
    orderNumber: "Đơn bán",
    batch: "Đợt",
    window: "Cửa sổ giao",
    warehouse: "Kho xuất",
    shortCartons: "Thiếu (thùng)",
    lines: "Dòng thiếu",
    alerts: "Cảnh báo",
    action: "Lập đơn sản xuất",
    producerSearch: "Gõ mã hoặc tên đơn vị…",
    producerNoMatch: "Không có đơn vị sản xuất nào khớp.",
    dialogTitle: "Lập đơn sản xuất",
    dialogDescription: (order: string, seq: number) =>
      `Đơn bán ${order}, đợt ${seq}. Chọn đơn vị sản xuất đang dùng — đơn nháp được tạo với các dòng còn thiếu của đợt.`,
    producer: "Đơn vị sản xuất",
    submit: "Lập đơn nháp",
    noProducers: "Chưa có đơn vị sản xuất đang dùng — thêm ở Danh mục đơn vị sản xuất.",
    /** Panel chi tiết đợt còn thiếu — xem đủ đơn bán, dòng, đơn đã lập trước khi lập (thay hộp chỉ chọn đơn vị). */
    openDetail: "Xem và lập đơn sản xuất",
    cancel: "Huỷ",
    panelTitle: (order: string, seq: number) => `${order} · Đợt ${seq}`,
    customer: "Khách",
    linesTitle: "Dòng cần sản xuất",
    linesHint:
      "Còn thiếu = Cần − Đã giữ ở kho − Đã có đơn SX (kể cả đơn nháp) chưa về. Đây là số thùng sẽ ghi vào đơn nháp mới.",
    lineSku: "SKU",
    lineNeeded: "Cần (thùng)",
    lineHeld: "Đã giữ ở kho",
    lineArriving: "Đã có đơn SX, chưa về",
    lineLacking: "Còn thiếu",
    coverageUnavailable: "Không đọc được lịch giao của đơn — chỉ hiện số thùng còn thiếu.",
    existingTitle: "Đơn sản xuất đã lập cho đơn bán này",
    existingEmpty: "Chưa có đơn sản xuất nào cho đơn bán này.",
    existingUnavailable: "Không tải được danh sách đơn sản xuất của đơn bán này.",
  },
  sample: {
    title: "Vòng mẫu in",
    notRequired: "Đơn này không cần khách duyệt mẫu in.",
    freeRounds: (counted: number, free: number | null) =>
      free === null ? `${counted} vòng tính phí mẫu` : `${counted} / ${free} vòng miễn phí đã dùng`,
    freeExceeded:
      "Số vòng mẫu đã vượt số lần in mẫu miễn phí của hợp đồng — báo Sale; phí phát sinh xử lý ngoài hệ thống.",
    empty: "Chưa có vòng mẫu nào.",
    round: (n: number) => `Vòng ${n}`,
    waiting: "Chờ khách duyệt",
    counted: "Tính vào số lần miễn phí",
    notCounted: "Không tính (lỗi in)",
    reprintReason: "Lý do in lại",
    // Nút Mở vòng đang khoá: nói còn thiếu gì ngay dưới (R7)
    missingFile: "Cần chọn ít nhất 1 tệp ảnh hoặc video mẫu.",
    missingReason: "Cần chọn lý do in lại.",
    fixFiles: "Sửa hoặc bỏ tệp không hợp lệ ở trên.",
    physicalSentOn: "Gửi mẫu vật ngày",
    customerNote: "Ghi chú của khách",
    openedAt: "Mở lúc",
    answeredAt: "Khách trả lời lúc",
    media: "Ảnh / video",
    mediaEmpty: "Chưa có ảnh / video.",
    view: "Xem",
    openFirst: "Tải mẫu vòng 1",
    openNext: "Mở vòng in lại",
    addMedia: "Thêm ảnh / video",
    recordPhysical: "Ghi ngày gửi mẫu vật",
    openTitle: "Mở vòng mẫu",
    openFirstDescription:
      "Tải ảnh / video mẫu thử đơn vị sản xuất in. Đơn chuyển Chờ duyệt mẫu in; Sale gửi thẻ duyệt mẫu cho khách.",
    openNextDescription:
      "Khách yêu cầu in lại. Phân loại lý do: lỗi in không tính vào số lần in mẫu miễn phí, khách đổi ý thì có tính.",
    addTitle: "Thêm ảnh / video cho vòng đang chờ",
    physicalTitle: "Ghi ngày gửi mẫu vật cho khách",
    files: "Tệp ảnh / video",
    filesHint: `Ảnh, MP4, QuickTime, WebM; tối đa ${LIMITS.mediaPerUploadMax} tệp, mỗi tệp ≤ 100 MB`,
    pickFiles: "Chọn tệp",
    removeFile: (name: string) => `Bỏ ${name}`,
    tooMany: `Tối đa ${LIMITS.mediaPerUploadMax} tệp mỗi lần`,
    tooLarge: (name: string) => `${name} lớn hơn 100 MB`,
    badType: (name: string) => `${name} không phải ảnh hoặc video được hỗ trợ`,
    filesRequired: "Chọn ít nhất một tệp",
    reasonRequired: "Chọn lý do in lại",
    sentOnRequired: "Chọn ngày gửi mẫu vật",
    physicalFuture: "Ngày gửi mẫu vật không được sau hôm nay",
    physicalOptional: "Ngày gửi mẫu vật (nếu có)",
    uploading: (done: number, total: number) => `Đang tải lên ${done}/${total}…`,
    uploadFailed: (name: string) => `Không tải được ${name}. Chọn lại tệp rồi thử lại.`,
    submitOpen: "Mở vòng",
    submitAdd: "Thêm",
    submitPhysical: "Lưu",
    countHint: "Vòng này sẽ tính vào số lần in mẫu miễn phí.",
    willExceed: "Mở vòng này sẽ vượt số lần in mẫu miễn phí — vẫn mở được, nhớ báo Sale.",
    viewFailed: "Không mở được tệp. Thử lại.",
  },
  schedule: {
    pageTitle: "Đơn sản xuất",
    searchPlaceholder: "Tìm theo mã đơn sản xuất, đơn bán, đơn vị, kho, SKU…",
    summarySearch: "Tìm kiếm chính",
    summaryColumnSearch: "Tìm trong cột",
    summaryColumns: "Cột hiển thị",
    // Hai tab theo việc của Điều phối sản xuất (docs 17 §4.12 bước 47): việc phải làm trước, việc theo dõi sau
    // Một trang "Đơn sản xuất" gộp lịch (docs 17 §4.12) và danh sách theo trạng thái (§5.3) — trước là hai mục menu trùng nhau
    tabs: {
      batches: "Cần lập đơn sản xuất",
      orders: "Tiến độ đơn đang mở",
      all: "Tất cả đơn sản xuất",
    },
    producerFilter: "Đơn vị sản xuất",
    warehouseFilter: "Kho",
    dateRange: "Khoảng ngày",
    from: "Từ ngày",
    to: "Đến ngày",
    /** Công tắc hiện sẵn trên thanh công cụ (thay hộp tích trong lọc cột Cảnh báo). */
    alertsSwitch: "Chỉ cảnh báo",
    all: "Tất cả",
    optionSearch: "Gõ để tìm…",
    optionEmpty: "Không có lựa chọn khớp",
    columnSearch: (column: string) => `Lọc theo ${column.toLocaleLowerCase("vi")}…`,
    ordersTitle: "Đơn sản xuất đang mở",
    // Hai loại empty tách riêng (api-conventions §8): chưa có dữ liệu ≠ lọc không ra kết quả
    ordersEmptyTitle: "Chưa có đơn sản xuất đang mở",
    ordersEmptyDescription: "Đơn sản xuất từ lúc lập (Nháp) tới khi nhập kho đủ sẽ hiện ở đây.",
    batchesEmptyTitle: "Không có đợt giao nào còn thiếu",
    batchesEmptyDescription: "Mọi đợt giao của đơn đã ký đều đủ hàng hoặc đã có đơn sản xuất phủ.",
    filteredTitle: "Không tìm thấy kết quả",
    filteredDescription: "Không có dòng nào khớp bộ lọc hiện tại.",
    clearFilters: "Bỏ bộ lọc",
    rangeInvalid: "Ngày bắt đầu phải trước hoặc bằng ngày kết thúc",
    errorCopy: errorCopy("Lịch sản xuất", "lịch sản xuất"),
    column: {
      code: "Đơn sản xuất",
      producer: "Đơn vị sản xuất",
      order: "Đơn bán · đợt",
      window: "Cửa sổ giao",
      warehouse: "Kho nhận",
      needBy: "Ngày cần hàng",
      expected: "Dự kiến xong",
      cartons: "Đã nhập / thùng",
      status: "Trạng thái",
      alerts: "Cờ trễ",
    },
    overdue: (days: number) => `Quá ${days} ngày`,
    dueIn: (days: number) => (days === 0 ? "Hôm nay" : `Còn ${days} ngày`),
  },
  alerts: {
    flagsTitle: "Cờ trễ",
    none: "Không có cảnh báo",
    since: (date: string) => `từ ${date}`,
    orderTitle: "Cảnh báo trễ của đơn",
    orderDescription:
      "Hệ thống tự mở và tự đóng cảnh báo khi điều kiện thay đổi. Không chặn thao tác nào; khách không thấy.",
    batch: (seq: number) => `Đợt ${seq}`,
    productionOrder: (code: string) => `Đơn sản xuất ${code}`,
    loadFailed: "Không tải được cảnh báo trễ.",
  },
} as const;

export const PRODUCTION_TOAST_MESSAGES = {
  producerCreated: "Đã thêm đơn vị sản xuất",
  producerUpdated: "Đã lưu đơn vị sản xuất",
  drawnUp: "Đã lập đơn sản xuất nháp",
  edited: "Đã lưu đơn sản xuất nháp",
  sent: "Đã gửi đơn sản xuất cho đơn vị sản xuất",
  accepted: "Đã ghi nhận đơn vị sản xuất nhận đơn",
  expectedChanged: "Đã cập nhật ngày hoàn thành dự kiến",
  productionStarted: "Đã ghi nhận bắt đầu sản xuất",
  cancelled: "Đã huỷ đơn sản xuất",
  closed: "Đã đóng đơn sản xuất",
  resent: "Đã xếp lịch gửi lại mail",
  roundOpened: "Đã mở vòng mẫu",
  mediaAdded: "Đã thêm ảnh / video",
  physicalRecorded: "Đã ghi ngày gửi mẫu vật",
} as const;

/** Mã lỗi BE (`ProducerService`, `ProductionOrderService`, `ProductionSampleService`, dispatch) → tiếng Việt. */
export const PRODUCTION_ERROR_MESSAGES: Readonly<Record<string, string>> = {
  PRODUCER_NOT_FOUND: "Không tìm thấy đơn vị sản xuất.",
  PRODUCER_CODE_TAKEN: "Mã đơn vị sản xuất đã được dùng.",
  PRODUCER_INACTIVE: "Đơn vị sản xuất đã ngừng dùng — chọn đơn vị khác.",
  PRODUCTION_ORDER_NOT_FOUND: "Không tìm thấy đơn sản xuất.",
  PRODUCTION_ORDER_STATUS_INVALID:
    "Thao tác không còn phù hợp với trạng thái đơn sản xuất. Dữ liệu đã được tải lại.",
  PRODUCTION_ORDER_NOT_ALLOWED:
    "Đơn bán chưa ở trạng thái cho phép lập đơn sản xuất (chưa xác nhận hoặc chưa chọn kho xuất).",
  PRODUCTION_ORDER_NOTHING_SHORT: "Đợt giao không còn thiếu thùng nào — danh sách đã được làm mới.",
  PRODUCTION_ORDER_EXCEEDS_SHORTAGE: "Số thùng vượt phần còn thiếu của đợt giao.",
  PRODUCTION_ORDER_HAS_DRAFT_RECEIPTS:
    "Còn phiếu nhập kho nháp theo đơn sản xuất này — xử lý phiếu nháp trước.",
  PRODUCTION_ORDER_SAMPLE_REQUIRED:
    "Đơn cần khách duyệt mẫu in — chỉ sang Đang sản xuất khi khách duyệt mẫu.",
  PRINT_FILE_MISMATCH:
    "File in không còn khớp bản thiết kế đã duyệt — không gửi được. Kiểm tra lại thiết kế của SKU.",
  PRODUCTION_ORDER_SLIP_NOT_FOUND: "Chưa có phiếu đơn sản xuất.",
  PRODUCTION_ORDER_SLIP_MISMATCH: "Phiếu đã lưu không còn khớp bản đã gửi — báo quản trị.",
  PRODUCTION_ORDER_RESEND_NOT_ALLOWED:
    "Chưa gửi lại được: đơn chưa gửi hoặc đã đóng, kênh là PDF, hoặc thư trước còn đang gửi.",
  PRODUCTION_ORDER_SAMPLE_NOT_REQUIRED: "Đơn này không cần khách duyệt mẫu in.",
  SAMPLE_ROUND_NOT_OPENABLE:
    "Chưa mở được vòng mới: vòng gần nhất còn chờ khách hoặc khách đã duyệt. Vòng mới chỉ mở sau khi khách yêu cầu in lại.",
  SAMPLE_ROUND_ANSWERED: "Khách đã trả lời vòng này — không sửa được nữa.",
  SAMPLE_ROUND_NOT_FOUND: "Không tìm thấy vòng mẫu.",
  UNSUPPORTED_MEDIA_TYPE: "Loại tệp không được hỗ trợ.",
  PAYLOAD_TOO_LARGE: "Tệp lớn hơn 100 MB.",
  STORAGE_ERROR: "Chưa lưu được tệp. Bấm Thử lại; nếu vẫn lỗi, báo Quản trị hệ thống.",
};
