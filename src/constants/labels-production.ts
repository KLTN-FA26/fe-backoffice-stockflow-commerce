/**
 * Nhãn màn sản xuất (kltn-docs 17 §4.3, §4.12, §5.3): Đơn sản xuất, vòng mẫu in, lịch sản xuất, cảnh báo trễ. Tách khỏi
 * `labels.ts` cho gọn; component đọc qua `PRODUCTION_LABELS`. Xưởng in ở `labels-workshop.ts`.
 */

import { PRODUCTION_LIMITS as LIMITS } from "./production";

import type { DelayAlertType, ReprintReason, SampleRoundResult } from "./production";

const errorCopy = (pageTitle: string, noun: string) => ({
  pageTitle,
  notFoundTitle: `Không tìm thấy ${noun}`,
  notFoundDescription: `${noun[0]?.toUpperCase()}${noun.slice(1)} không tồn tại hoặc nằm ngoài phạm vi được giao.`,
  forbiddenDescription: `Tài khoản chưa có quyền xem ${noun}.`,
  noReadDescription: `Tài khoản chưa có quyền xem ${noun}. Liên hệ quản trị để được cấp quyền.`,
});

export const REPRINT_REASON_LABELS = {
  PRINT_DEFECT: "Lỗi in của xưởng",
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
  AT_RISK: "Dự kiến xong muộn hơn ngày cần hàng.",
  PRODUCTION_LATE: "Quá ngày cần hàng mà chưa nhập kho đủ.",
  PO_NEEDED: "Sắp tới ngày giao mà còn thùng chưa có đơn sản xuất.",
  DELIVERY_LATE: "Quá cửa sổ giao mà chưa bàn giao hết.",
} as const satisfies Record<DelayAlertType, string>;

export const PRODUCTION_LABELS = {
  navGroup: "Sản xuất",
  order: {
    pageTitle: "Đơn sản xuất",
    noun: "Đơn sản xuất",
    searchPlaceholder: "Tìm trong trang theo mã đơn sản xuất hoặc SKU",
    drawUp: "Lập đơn sản xuất",
    // Link từ chi tiết đơn bán (chữ thường: "đơn sản xuất" là danh từ chung trong câu, như các nhãn S11-10)
    drawUpFromOrder: "Lập đơn sản xuất",
    all: "Tất cả",
    statusFilter: "Trạng thái",
    workshopFilter: "Xưởng",
    warehouseFilter: "Kho nhận",
    /** Chip lọc theo id khi không đọc được danh mục và chưa có dòng nào mang tên — không hiện mảnh UUID (#286). */
    pickedFilter: "Đã chọn",
    summarySearch: "Tìm trong trang",
    emptyTitle: "Chưa có đơn sản xuất",
    emptyDescription: "Lập từ đợt giao còn thiếu của đơn bán.",
    errorCopy: errorCopy("Đơn sản xuất", "Đơn sản xuất"),
    column: {
      code: "Mã",
      workshop: "Xưởng",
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
    workshop: "Xưởng",
    warehouse: "Kho nhận",
    needBy: "Ngày cần hàng",
    expected: "Dự kiến xong",
    sample: "Duyệt mẫu in",
    sampleOn: "Cần khách duyệt mẫu in",
    sampleOff: "Không cần duyệt mẫu",
    sampleDefaultHint: "Có SKU sản xuất lần đầu",
    waiverReason: "Lý do tắt duyệt mẫu",
    note: "Ghi chú",
    drawnUpBy: "Người lập",
    sentBy: "Người gửi",
    // Đơn gửi trước 2026-11-20 còn bước duyệt (docs 17 BR-23 chốt lại) — chỉ hiện khi BE trả
    approvedBy: "Người duyệt",
    submittedAt: "Gửi duyệt lúc",
    approvedAt: "Duyệt lúc",
    acceptanceNote: "Ghi chú khi nhận đơn",
    productionStartedAt: "Bắt đầu sản xuất lúc",
    returnedReason: "Lý do về nháp",
    cancellationReason: "Lý do huỷ",
    closingReason: "Lý do đóng",
    lines: "Dòng sản xuất",
    lineColumns: {
      sku: "SKU",
      cartons: "Số thùng",
      totalUnits: "Tổng cái",
      packing: "Yêu cầu đóng gói / dán nhãn",
      awaiting: "Chờ kho đếm",
      received: "Đã nhập",
      remaining: "Còn phải làm",
      actions: "Thao tác",
    },
    perCarton: (units: string) => `${units} / thùng`,
    history: "Lịch sử trạng thái",
    historyEmpty: "Chưa có lịch sử",
    system: "Hệ thống",
    you: "Bạn",
    userShort: (id: string) => `NV ${id.slice(0, 8)}`,
    youNamed: (name: string) => `${name} (bạn)`,
    // Đơn cũ / tài khoản không còn: không hiện mã nhân viên
    unknownUser: "Nhân viên",
    salesOrderFallback: "Đơn bán",
    capacityTitle: "Cảnh báo sức chứa kho nhận",
    capacityProjected: (code: string, m3: string | null) =>
      m3 === null ? `Kho ${code} không đủ chỗ.` : `Kho ${code} thiếu khoảng ${m3} m³.`,
    capacityIfAllApproved: (code: string) => `Kho ${code} thiếu chỗ nếu gửi hết đơn nháp.`,
    loadingRefs: "Đang tải…",
    profile: "Hồ sơ đơn sản xuất",
    lifecycle: "Vòng đời đơn sản xuất",
    progress: "Tiến độ nhập kho",
    progressValue: (received: string, total: string, pct: number) =>
      `${received} / ${total} thùng · ${pct}%`,
    daysLeft: (n: number) => (n >= 0 ? `còn ${n} ngày` : `quá ${-n} ngày`),
    expectedLate: (n: number) => `trễ ${n} ngày so với ngày cần`,
    notes: "Ghi chú & lý do",
    lineDesign: "Thiết kế",
    lineImage: "Ảnh",
    viewDesign: (sku: string) => `Xem thiết kế ${sku}`,
    designNone: "Chưa gắn thiết kế",
    moreActions: "Thao tác khác với đơn sản xuất",
    tabs: {
      label: "Thông tin thêm của đơn sản xuất",
      samples: "Vòng mẫu in",
      slip: "Phiếu sản xuất",
      writeOffs: "Thùng hỏng",
      receipts: "Phiếu nhận",
      history: "Lịch sử",
    },
    historyColumns: {
      at: "Thời điểm",
      change: "Chuyển trạng thái",
      reason: "Lý do",
      by: "Người thực hiện",
    },
    /** Câu hệ thống ghi trong lịch sử (`features/production-order/history-reason.ts`). */
    historyReasons: {
      sampleUploaded: (round: string) => `Gửi mẫu in vòng ${round}`,
      sampleApproved: (round: string) => `Khách duyệt mẫu in vòng ${round}`,
      goodsBeforeStart: (receipt: string) => `Hàng về theo phiếu ${receipt} trước khi ghi nhận in`,
      receivedInFull: (receipt: string) => `Nhập đủ theo phiếu ${receipt}`,
      receivedInPart: (receipt: string) => `Nhập một phần theo phiếu ${receipt}`,
      replacesDamaged: "Bù thùng hỏng",
      salesOrderCancelled: (order: string, why: string | null) =>
        `Đơn bán ${order} bị huỷ${why ? `: ${why}` : ""}`,
      salesOrderRestClosed: (order: string, why: string | null) =>
        `Đơn bán ${order} đã đóng phần còn lại${why ? `: ${why}` : ""}`,
      warehouseMoved: (warehouse: string) =>
        `Đơn bán chuyển sang kho ${warehouse}, cần lập lại đơn ở đó`,
      makeUpCancelled: (card: string) => `Huỷ giao bù của thẻ ${card}`,
    },
    receiptColumns: {
      number: "Số phiếu",
      warehouse: "Kho",
      cartons: "Số thùng",
      countedOf: (counted: number, handedOver: number) => `${counted}/${handedOver}`,
      receivedAt: "Mở lúc",
      receivedBy: "Người mở",
      confirmedAt: "Xác nhận lúc",
      status: "Trạng thái",
    },
    receiptsEmpty: "Chưa có phiếu nhận",
    receiptsError: "Không tải được phiếu nhận.",
  },
  /** Bàn giao thùng đã in cho kho đếm (17 §4.3 bước 11; BE `POST /goods-receipts/production/handovers`). */
  handover: {
    title: (code: string) => `Bàn giao ${code}`,
    submit: "Bàn giao",
    cartons: "Bàn giao (thùng)",
    cartonsOf: (sku: string) => `Số thùng bàn giao ${sku}`,
    fillAll: "Điền hết",
    note: "Ghi chú",
    total: (n: string) => `Tổng: ${n} thùng`,
    openTitle: "Chờ kho đếm",
    column: {
      receipt: "Phiếu nhận",
      openedAt: "Bàn giao lúc",
      lines: "Thùng",
      actions: "Thao tác",
    },
    line: (sku: string, n: string) => `${sku}: ${n} thùng`,
    withdraw: "Rút bàn giao",
    withdrawTitle: (receipt: string) => `Rút bàn giao ${receipt}?`,
    withdrawDescription: (n: string) => `${n} thùng về lại phần còn phải làm. Phiếu nhận bị huỷ.`,
    validation: {
      whole: "Số nguyên, ít nhất 1",
      exceeds: (n: string) => `Còn ${n} thùng`,
      exceedsRemaining: "Vượt phần còn phải làm",
      noteMax: `Tối đa ${LIMITS.handoverNoteMax} ký tự`,
      empty: "Nhập số thùng",
    },
  },
  /** Phiếu đơn sản xuất, có từ lúc gửi (BE `GET /production-orders/{id}/slip`). */
  slip: {
    title: "Phiếu sản xuất",
    download: "Tải phiếu PDF",
    downloading: "Đang lấy link…",
  },
  /** Thùng đã ghi hỏng và đơn sản xuất bù (docs 17 §4.13; BE `GET …/write-offs`, `POST …/replacements`). */
  writeOff: {
    title: "Thùng đã ghi hỏng",
    loadFailed: "Không tải được thùng hỏng.",
    column: {
      sku: "SKU",
      lpn: "Mã thùng",
      number: "Số phiếu",
      postedAt: "Ghi hỏng lúc",
      madeUpBy: "Đơn bù",
    },
    selected: (n: number) => `Đã chọn ${n} thùng`,
    cartons: (n: number) => `${n} thùng`,
    drawUp: "Lập đơn bù",
    dialogTitle: "Lập đơn bù thùng hỏng",
    nothingShort: "Có mã không còn thiếu. Lập riêng từng mã.",
    nothingShortOne:
      "Không đợt nào còn thiếu mã này. Thùng giao bù còn thiếu thì lập ở thẻ giao thiếu của đơn bán.",
    submit: "Lập đơn nháp",
  },
  /** Loại đơn sản xuất (BE `ProductionOrderKind`); STANDARD không cần nhãn. */
  kind: {
    REPLACEMENT: "Bù thùng hỏng",
    MAKE_UP: "Giao bù",
    replaces: "Bù cho đơn",
    replacements: "Đơn bù",
  },
  actions: {
    title: "Trạng thái & thao tác",
    edit: "Sửa nháp",
    send: "Gửi xưởng",
    accept: "Ghi nhận xưởng nhận",
    changeExpected: "Đổi ngày dự kiến",
    startProduction: "Bắt đầu sản xuất",
    handOver: "Bàn giao",
    createReceipt: "Lập phiếu nhận",
    cancel: "Huỷ đơn",
    close: "Đóng đơn",
  },
  dialogs: {
    sendTitle: (workshop: string | null) => `Gửi đơn sản xuất cho ${workshop ?? "xưởng"}?`,
    sendDescription: "Gửi rồi không sửa được nữa, chỉ huỷ và lập đơn mới.",
    // Lỗi kho tệp khi gửi: nói đơn còn Nháp, việc tiếp theo và ai xử lý (không nói "Kho lưu trữ tệp đang lỗi")
    sendStorageError:
      "Chưa lưu được phiếu sản xuất nên chưa gửi. Đơn vẫn là Nháp. Bấm Thử lại; nếu vẫn lỗi, báo Quản trị hệ thống.",
    retry: "Thử lại",
    cancelTitle: "Huỷ đơn sản xuất",
    cancelDescription: "Huỷ rồi không mở lại được.",
    // Hệ thống không báo xưởng thay Điều phối (docs 17 §4.3)
    cancelSentDescription: "Huỷ rồi không mở lại được. Nhớ báo xưởng dừng.",
    cancelReason: "Lý do huỷ",
    closeTitle: "Đóng đơn sản xuất",
    closeDescription: "Phần còn thiếu sẽ cần đơn sản xuất mới.",
    closeReason: "Lý do đóng",
    acceptTitle: "Ghi nhận xưởng đã nhận đơn",
    acceptNote: "Ghi chú",
    acceptNoteHint: "Ghi một lần, không sửa được",
    acceptNotePlaceholder: "VD: anh Hùng xác nhận",
    expectedTitle: "Đổi ngày dự kiến xong",
    startTitle: "Bắt đầu sản xuất hàng loạt",
    /** Dưới ô ngày của hộp "Bắt đầu sản xuất": ngày ở đó là tuỳ chọn. */
    startDateHint: "Để trống: giữ ngày đã ghi",
    expectedDate: "Ngày dự kiến xong",
    expectedRequired: "Chọn ngày dự kiến xong",
    expectedPast: "Ngày dự kiến không được ở quá khứ",
    // Nút ngày nhanh + lý do nút Xác nhận đang khoá (R7)
    quickLabel: "Chọn nhanh ngày",
    quickNeedBy: "Bằng ngày cần hàng",
    quickDays: (days: number) => `Sau ${days} ngày`,
    expectedMissing: "Chưa chọn ngày.",
    later: (needBy: string) => `Muộn hơn ngày cần hàng ${needBy}.`,
    confirm: "Xác nhận",
  },
  edit: {
    title: "Sửa đơn sản xuất nháp",
    description: "Số thùng không vượt phần còn thiếu của đợt giao.",
    submit: "Lưu nháp",
    workshop: "Xưởng",
    workshopPlaceholder: "Chọn xưởng",
    workshopMethods: (names: string) => (names ? `In: ${names}` : "Chưa in cách nào"),
    needBy: "Ngày cần hàng",
    note: "Ghi chú",
    sample: "Cần khách duyệt mẫu in",
    waiverReason: "Lý do tắt duyệt mẫu",
    waiverHint: "Có SKU sản xuất lần đầu",
    cartons: "Số thùng",
    packing: "Yêu cầu đóng gói / dán nhãn",
    validation: {
      workshopRequired: "Chọn xưởng",
      needByRequired: "Chọn ngày cần hàng",
      cartonsMin: "Số thùng nguyên, ít nhất 1",
      textMax: `Tối đa ${LIMITS.textMax} ký tự`,
      waiverRequired: "Nhập lý do tắt duyệt mẫu in",
      exceedsShortage: "Vượt phần còn thiếu của đợt giao",
    },
  },
  drawUp: {
    drawable: (count: number) => `Lập được (${count})`,
    blocked: (count: number) => `Chưa lập được (${count})`,
    held: (reason: string | null) =>
      reason ? `Đơn đang tạm giữ: ${reason} — gỡ tạm giữ trước` : "Đơn đang tạm giữ",
    holdHints: {
      DELIVERY_FAILED: "Chờ Sale quyết định hồ sơ giao thất bại",
    } as Readonly<Partial<Record<string, string>>>,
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
    submit: "Lập đơn nháp",
    cancel: "Huỷ",
    panelTitle: (order: string, seq: number) => `${order} · Đợt ${seq}`,
    customer: "Khách hàng",
    linesTitle: "Dòng cần sản xuất",
    linesHint: "Còn thiếu = Cần − Đã giữ ở kho − Đang SX (kể cả đơn nháp).",
    lineSku: "SKU",
    lineNeeded: "Cần (thùng)",
    lineHeld: "Đã giữ ở kho",
    lineArriving: "Đang SX",
    lineLacking: "Còn thiếu",
    linePerCarton: "SL/thùng",
    lineLackingUnits: "Thiếu (cái)",
    linesTotal: (cartons: string, units: string | null) =>
      units === null ? `Còn thiếu: ${cartons} thùng` : `Còn thiếu: ${cartons} thùng · ${units} cái`,
    /** Dòng phụ dưới tiêu đề panel — thông tin mới, không lặp số đơn / đợt đã có ở tiêu đề. */
    panelSummary: (cartons: number, window: string) => `Thiếu ${cartons} thùng · giao ${window}`,
    noWarehouse: "Chưa chọn kho xuất",
    /** Sub-line of a batch whose order has no shipping warehouse yet (the coordinator chooses it on the order). */
    chooseWarehouse: "Chọn kho xuất ở đơn",
    // Điều hướng hàng đợi trong panel (đợt trước / sau trong danh sách đang lọc)
    queuePosition: (index: number, total: number) => `${index}/${total}`,
    prevBatch: "Đợt trước",
    nextBatch: "Đợt sau",
    drawnNotice: (code: string) => `Đã lập đơn nháp ${code} — đang hiện đợt kế tiếp.`,
    /** Kho nhiều xưởng: đợt còn thiếu sau đơn vừa lập, panel ở lại để giao tiếp cho xưởng khác. */
    drawnStay: (code: string) => `Đã lập đơn nháp ${code}. Còn thiếu thùng.`,
    drawnOpen: "Mở đơn nháp",
    // Đơn nháp sẽ tạo (BE tự điền theo docs 17 §4.3 bước 6, BR-26)
    preview: (lines: number, cartons: string, units: string | null) =>
      `${lines} dòng · ${cartons} thùng${units === null ? "" : ` · ${units} cái`}`,
    previewWarehouse: (code: string) => `Kho nhận ${code}`,
    // Lý do khoá nút "Lập đơn nháp" (backoffice-erp-ui A1: nút bị khoá phải nói lý do)
    blockedNoWarehouse: "Đơn bán chưa chọn kho xuất.",
    goToOrder: "Mở đơn bán",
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
    freeExceeded: "Đã vượt số lần in mẫu miễn phí của hợp đồng. Báo Sale.",
    empty: "Chưa có vòng mẫu nào.",
    round: (n: number) => `Vòng ${n}`,
    waiting: "Chờ khách duyệt",
    counted: "Tính vào số lần miễn phí",
    notCounted: "Không tính (lỗi in)",
    reprintReason: "Lý do in lại",
    // Nút Tải mẫu đang khoá: nói còn thiếu gì ngay dưới (R7)
    missingFile: "Chưa chọn tệp.",
    missingReason: "Chưa chọn lý do in lại.",
    fixFiles: "Sửa hoặc bỏ tệp không hợp lệ ở trên.",
    physicalSentOn: "Gửi mẫu vật ngày",
    customerNote: "Ghi chú của khách",
    openedAt: "Mở lúc",
    answeredAt: "Khách trả lời lúc",
    media: "Ảnh / video",
    mediaEmpty: "Chưa có ảnh / video.",
    view: "Xem",
    /** Nút chính đầu trang đơn sản xuất: vòng 1, hoặc vòng in lại khi khách yêu cầu. */
    openRound: (roundNo: number) => `Tải mẫu vòng ${roundNo}`,
    addMedia: "Thêm ảnh / video",
    recordPhysical: "Ghi ngày gửi mẫu vật",
    openTitle: "Tải mẫu in",
    openFirstDescription: "Tải xong, khách nhận thẻ duyệt mẫu.",
    openNextDescription: "Khách yêu cầu in lại.",
    addTitle: "Thêm ảnh / video cho vòng đang chờ",
    physicalTitle: "Ghi ngày gửi mẫu vật cho khách",
    files: "Tệp ảnh / video",
    filesHint: `Tối đa ${LIMITS.mediaPerUploadMax} tệp, mỗi tệp 100 MB`,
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
    uploadFailed: (name: string) => `Không tải được ${name}. Thử lại hoặc bỏ tệp này.`,
    uploadReady: "Chờ tải lên",
    uploadDone: "Đã tải lên",
    uploadActive: "Đang tải lên…",
    retryFile: (name: string) => `Thử lại ${name}`,
    uploadIncomplete: "Có tệp tải lỗi. Thử lại hoặc bỏ tệp lỗi trước khi gửi.",
    galleryPrevious: "Tệp trước",
    galleryNext: "Tệp sau",
    galleryClose: "Đóng xem mẫu",
    mediaLoading: "Đang tải bản xem trước…",
    submitOpen: "Tải mẫu",
    submitAdd: "Thêm",
    submitPhysical: "Lưu",
    countHint: "Vòng này sẽ tính vào số lần in mẫu miễn phí.",
    willExceed: "Vòng này vượt số lần in mẫu miễn phí. Báo Sale.",
    viewFailed: "Không mở được tệp. Thử lại.",
  },
  schedule: {
    pageTitle: "Đơn sản xuất",
    searchPlaceholder: "Tìm theo mã đơn sản xuất, đơn bán, xưởng, kho hoặc SKU",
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
    workshopFilter: "Xưởng",
    warehouseFilter: "Kho",
    dateRange: "Khoảng ngày",
    from: "Từ ngày",
    to: "Đến ngày",
    /** Cột "Cảnh báo" trong bảng "Bộ lọc" — một ô tick, gom cùng các lọc khác thay vì công tắc rời trên thanh. */
    alertsFilter: "Cảnh báo",
    alertsOnly: "Chỉ dòng có cảnh báo",
    all: "Tất cả",
    optionSearch: "Gõ để tìm…",
    optionEmpty: "Không có lựa chọn khớp",
    columnSearch: (column: string) => `Lọc theo ${column.toLocaleLowerCase("vi")}…`,
    ordersTitle: "Đơn sản xuất đang mở",
    ordersCaption: (count: number) => `${count} đơn sản xuất`,
    // Hai loại empty tách riêng (api-conventions §8): chưa có dữ liệu ≠ lọc không ra kết quả
    ordersEmptyTitle: "Chưa có đơn sản xuất đang mở",
    ordersEmptyDescription: "Gồm đơn từ lúc lập nháp tới khi nhập kho đủ.",
    // Shown only when no batch is short of cartons at all; a group with none is left out
    batchesEmptyTitle: "Không có đợt lập được",
    batchesEmptyDescription: "",
    filteredTitle: "Không tìm thấy kết quả",
    filteredDescription: "Không có dòng nào khớp bộ lọc hiện tại.",
    clearFilters: "Bỏ bộ lọc",
    rangeInvalid: "Ngày bắt đầu phải trước hoặc bằng ngày kết thúc",
    errorCopy: errorCopy("Lịch sản xuất", "lịch sản xuất"),
    column: {
      code: "Đơn sản xuất",
      workshop: "Xưởng",
      order: "Đơn bán · đợt",
      window: "Cửa sổ giao",
      warehouse: "Kho nhận",
      needBy: "Ngày cần hàng",
      expected: "Dự kiến xong",
      cartons: "Đã nhập / thùng",
      status: "Trạng thái",
      alerts: "Cảnh báo",
    },
    overdue: (days: number) => `Quá ${days} ngày`,
    dueIn: (days: number) => (days === 0 ? "Hôm nay" : `Còn ${days} ngày`),
  },
  alerts: {
    flagsTitle: "Cảnh báo",
    none: "Không có cảnh báo",
    since: (date: string) => `từ ${date}`,
    orderTitle: "Cảnh báo trễ của đơn",
    orderLead: "Cảnh báo trễ:",
    orderDescription: "Tự mở, tự đóng. Khách không thấy.",
    batch: (seq: number) => `Đợt ${seq}`,
    productionOrder: (code: string) => `Đơn sản xuất ${code}`,
    loadFailed: "Không tải được cảnh báo trễ.",
  },
} as const;

export const PRODUCTION_TOAST_MESSAGES = {
  drawnUp: "Đã lập đơn sản xuất nháp",
  edited: "Đã lưu đơn sản xuất nháp",
  replacementDrawnUp: "Đã lập đơn bù",
  sent: "Đã gửi đơn sản xuất cho xưởng",
  accepted: "Đã ghi nhận xưởng nhận đơn",
  expectedChanged: "Đã đổi ngày dự kiến xong",
  productionStarted: "Đã ghi nhận bắt đầu sản xuất",
  handedOver: "Đã bàn giao cho kho",
  handoverWithdrawn: "Đã rút bàn giao",
  cancelled: "Đã huỷ đơn sản xuất",
  closed: "Đã đóng đơn sản xuất",
  roundOpened: "Đã tải mẫu",
  mediaAdded: "Đã thêm ảnh / video",
  physicalRecorded: "Đã ghi ngày gửi mẫu vật",
} as const;

/** Mã lỗi BE (`ProductionOrderService`, `WorkshopService.choose`, `ProductionSampleService`, phiếu) → tiếng Việt. */
export const PRODUCTION_ERROR_MESSAGES: Readonly<Record<string, string>> = {
  // `ProductionOrderService.plates` (quote round): the line's plate set changed since the screen read it.
  PLATE_SET_STATE_INVALID: "Bộ khuôn vừa đổi, đã tải lại.",
  // ADR-0023: hai câu dự phòng — BE nêu SKU, cách in và tên xưởng (`WarehousePrintCapability`), màn hình hiện câu đó trước.
  WORKSHOP_CANNOT_PRINT: "Xưởng này không in được cách in của thiết kế.",
  WAREHOUSE_CANNOT_PRINT: "Kho này không in được cách in của thiết kế.",
  WORKSHOP_CHOICE_REQUIRED: "Kho có nhiều xưởng đang dùng: chọn xưởng và số thùng giao xưởng đó.",
  WORKSHOP_NOT_FOUND: "Không tìm thấy xưởng.",
  WORKSHOP_INACTIVE: "Xưởng đã ngừng dùng — chọn xưởng khác.",
  PRODUCTION_ORDER_WRITE_OFF_INVALID: "Có thùng không còn là thùng hỏng của đơn này. Đã tải lại.",
  PRODUCTION_ORDER_WRITE_OFF_MADE_UP: "Có thùng đã được đơn khác bù. Đã tải lại.",
  PRODUCTION_ORDER_NOT_FOUND: "Không tìm thấy đơn sản xuất.",
  PRODUCTION_ORDER_STATUS_INVALID:
    "Thao tác không còn phù hợp với trạng thái đơn sản xuất. Dữ liệu đã được tải lại.",
  PRODUCTION_ORDER_NOT_ALLOWED:
    "Đơn bán chưa ở trạng thái cho phép lập đơn sản xuất (chưa xác nhận hoặc chưa chọn kho xuất).",
  /** Soát luồng L6 (BE-API): đơn bán chưa có kho xuất — hàng sản xuất về đúng kho xuất; Điều phối chọn kho (§11). */
  PRODUCTION_ORDER_AWAITING_SHIPPING_WAREHOUSE:
    "Đơn chưa có kho xuất: hàng sản xuất về đúng kho xuất. Chọn kho xuất ở chi tiết đơn trước.",
  PRODUCTION_ORDER_NOTHING_SHORT: "Đợt giao không còn thiếu thùng nào — danh sách đã được làm mới.",
  PRODUCTION_ORDER_EXCEEDS_SHORTAGE: "Số thùng vượt phần còn thiếu của đợt giao.",
  PRODUCTION_ORDER_HAS_DRAFT_RECEIPTS:
    "Đơn sản xuất này còn phiếu nhận nháp, xử lý phiếu đó trước.",
  // Bàn giao (BE `GoodsReceipts.handOver` / `withdrawHandover`)
  HANDOVER_EXCEEDS_PRODUCTION_ORDER: "Vượt phần còn phải làm. Đã tải lại số mới.",
  HANDOVER_COUNTING_STARTED: "Kho đã bắt đầu đếm phiếu này nên không rút được.",
  PRODUCTION_ORDER_NOT_RECEIVABLE: "Đơn sản xuất này hiện không bàn giao được. Đã tải lại.",
  RECEIPT_LINE_NOT_ON_PRODUCTION_ORDER: "Có dòng không còn trong đơn sản xuất. Đã tải lại.",
  INVALID_RECEIPT_TRANSITION: "Phiếu nhận đã xử lý xong nên không rút được. Đã tải lại.",
  GOODS_RECEIPT_NOT_FOUND: "Không tìm thấy phiếu nhận.",
  PRODUCTION_ORDER_SAMPLE_REQUIRED:
    "Đơn cần khách duyệt mẫu in — chỉ sang Đang sản xuất khi khách duyệt mẫu.",
  /**
   * docs 12 BR-10 / 17 BR-23: file trong kho lưu trữ không còn khớp checksum đã chốt → chặn. Câu dự phòng — BE trả câu
   * tiếng Việt nêu SKU (`refusal.productionOrder.printFileMismatch`), màn hình hiện câu đó trước.
   */
  PRINT_FILE_MISMATCH:
    "File của bản thiết kế đã duyệt không còn khớp mã kiểm tra (checksum) đã chốt — không gửi sản xuất được. Khách tạo bản sửa thiết kế và gửi duyệt lại (Sale hướng dẫn qua chat).",
  /**
   * docs 12 BR-10 (§6 "File trong kho lưu trữ bị thay / hỏng sau khi duyệt"): kho lưu trữ không còn file của bản thiết
   * kế đã duyệt — lỗi nghiệp vụ 409, không phải kho tệp mất kết nối (`STORAGE_ERROR` 503, bấm Thử lại). Câu dự phòng —
   * BE trả câu nêu SKU và loại file (`refusal.productionOrder.printFileMissing`), màn hình hiện câu đó trước.
   */
  PRINT_FILE_MISSING:
    "Kho lưu trữ tệp không còn file của bản thiết kế đã duyệt — không gửi sản xuất được. Khách tạo bản sửa thiết kế và gửi duyệt lại (Sale hướng dẫn qua chat).",
  PRODUCTION_ORDER_SLIP_NOT_FOUND: "Chưa có phiếu sản xuất.",
  PRODUCTION_ORDER_SLIP_MISMATCH: "Phiếu đã lưu không còn khớp bản đã gửi — báo quản trị.",
  PRODUCTION_ORDER_SAMPLE_NOT_REQUIRED: "Đơn này không cần khách duyệt mẫu in.",
  SAMPLE_ROUND_NOT_OPENABLE:
    "Chưa mở được vòng mới: vòng gần nhất còn chờ khách hoặc khách đã duyệt. Vòng mới chỉ mở sau khi khách yêu cầu in lại.",
  SAMPLE_ROUND_ANSWERED: "Khách đã trả lời SKU / vòng này — không thêm ảnh được nữa.",
  SAMPLE_ROUND_NOT_FOUND: "Không tìm thấy vòng mẫu.",
  /** BE 404: the SKU is no longer in the round (the round changed elsewhere) — the screen reloads it. */
  SAMPLE_ROUND_LINE_NOT_FOUND: "SKU này không còn trong vòng mẫu in — đã tải lại vòng mẫu.",
  UNSUPPORTED_MEDIA_TYPE: "Loại tệp không được hỗ trợ.",
  PAYLOAD_TOO_LARGE: "Tệp lớn hơn 100 MB.",
  STORAGE_ERROR: "Chưa lưu được tệp. Bấm Thử lại; nếu vẫn lỗi, báo Quản trị hệ thống.",
};

/** Loại file trong hồ sơ in (`files[].kind`, FE-02 §2). */
export const DOSSIER_FILE_KIND_LABELS: Readonly<Record<string, string>> = {
  SLIP: "Phiếu sản xuất",
  PRINT_READY: "File in",
  TECHNICAL_SPEC: "Đặc tả thiết kế",
  PRODUCTION_INSTRUCTION: "Hướng dẫn sản xuất",
  CUSTOMER_PREVIEW: "Ảnh xem trước",
  ORIGINAL_IMAGE: "Ảnh gốc",
  SOURCE_FILE: "Tệp nguồn",
};

/** Hồ sơ in của một dòng đơn sản xuất (FE-02 §B11, FE-01 §3.2 bước 11). */
export const PRODUCTION_DOSSIER_LABELS = {
  open: "Hồ sơ in",
  title: (sku: string) => `Hồ sơ in · ${sku}`,
  print: "Thông tin in",
  printUnreadable: "Không đọc được thông tin in của bản chốt.",
  printText: (method: string, layout: string, colours: number, plates: number) =>
    `${method} · ${layout} · ${colours} màu (${plates} bản)`,
  overLimitReason: "Lý do duyệt vượt màu",
  inks: "Mực",
  inkFlags: { white: "trắng", spot: "pha", special: "đặc biệt" },
  files: "File",
  noFiles: "Chưa có file nào.",
  download: "Tải",
  downloadAria: (name: string) => `Tải ${name}`,
  imageRights: "Quyền sử dụng hình ảnh",
  imageRightsText: (who: string, at: string) => `Do ${who} cam kết lúc ${at}.`,
  /** The version of the wording agreed to: only for whoever looks that wording up, so it stays in the tooltip. */
  imageRightsTerms: (code: string) => `Bản cam kết ${code}`,
  imageRightsUnknownUser: "tài khoản không còn",
  imageRightsNone: "Chưa ghi nhận",
  missing: (names: string) => `Thiếu file: ${names}`,
  missingUnnamed: "file của bộ đã duyệt",
  storageError: "Không kết nối được kho file, thử lại.",
  loadError: "Không đọc được hồ sơ.",
  close: "Đóng",
} as const;
