/**
 * Trạm kiểm thùng (docs 08, BE 4C-6) — nhãn, thông báo và lỗi tiếng Việt.
 *
 * `constants/` là tầng thấp nhất: không import gì ngoài chính nó. Mã lỗi lấy nguyên văn từ BE `ErrorCode.java`; BE
 * chỉ trả message tiếng Anh không ổn định nên FE không hiển thị chuỗi đó.
 */

import { ORDER_HOLD_REASON_LABELS, type ORDER_HOLD_REASONS } from "./labels-order";
import { CARTON_CHECK_LIMITS } from "./numbers";

export const CARTON_CHECK_UI_LABELS = {
  /** Mục menu bên trái. */
  navTitle: "Kiểm thùng",
  queueTitle: "Hàng chờ kiểm thùng",
  queueSubtitle:
    "Đơn đã lấy hàng xong, thùng đã ở khu xuất hàng; cũ nhất trước. Mở một đơn để quét LPN và mã nhãn vận chuyển của từng thùng rồi hoàn tất.",
  stationTitle: "Kiểm thùng",
  queueCaption: "đơn chờ kiểm thùng",
  refetching: "Đang tải lại hàng chờ kiểm thùng",
  openStation: "Mở trạm",
  emptyTitle: "Không có đơn nào chờ kiểm thùng",
  emptyDescription:
    "Chưa có đơn nào đã lấy hàng xong ở khu xuất hàng trong phạm vi kho bạn được xem, hoặc bộ lọc hiện tại không khớp. Đơn có thùng còn ở khu chờ xuất chỉ vào hàng chờ sau khi quản lý kho chuyển cả tác vụ sang khu xuất hàng. Đơn đang treo vẫn hiện trong hàng chờ (làm mờ, kèm lý do treo) — không bị ẩn.",
  clearFilters: "Bỏ bộ lọc",
  filters: {
    warehouse: "Kho",
    status: "Trạng thái",
    all: "Tất cả",
    allWaiting: "Đang chờ (mặc định)",
    statusSearch: "Tìm trạng thái…",
    statusEmpty: "Không có trạng thái phù hợp.",
    columnSearch: (label: string) => `Tìm theo ${label.toLocaleLowerCase("vi")}…`,
    summaryColumnSearch: "Tìm trong cột",
    pageScope: "Lọc trong trang đang xem",
    warehouseLoadFailed: "Không tải được danh sách kho.",
  },
  statusFilter: {
    PENDING: "Chờ bắt đầu",
    IN_PROGRESS: "Đang kiểm thùng",
  },
  queueColumns: {
    order: "Đơn hàng",
    warehouse: "Kho",
    pickedAt: "Lấy xong",
    picker: "Người lấy",
    starter: "Người kiểm",
    status: "Trạng thái",
    cartons: "Thùng",
    shipments: "Lô giao",
    actions: "Thao tác",
  },
  noStarter: "Chưa bắt đầu",
  /**
   * Đơn đang treo (BE `PACK_ORDER_ON_HOLD`, WF4-K2; docs 08 §6): quét kiểm vẫn làm được, chỉ quét nhãn vận chuyển (kiểm xong thùng) và
   * hoàn tất bị chặn tới khi Sale gỡ treo (kèm ghi chú).
   */
  hold: {
    banner: (reason: string) => `Đơn treo – ${reason} – chờ Sale gỡ treo`,
    bannerDescription:
      "Vẫn bắt đầu kiểm, quét LPN và loại thùng hỏng được. Quét nhãn vận chuyển (kiểm xong thùng) và hoàn tất kiểm thùng tạm dừng tới khi Sale gỡ treo (kèm ghi chú).",
    /** Nhãn lý do khi BE gửi mã mà FE chưa biết. */
    unknownReason: "chưa rõ lý do",
    /** Chữ nhỏ cạnh nút bị tắt vì đơn treo. */
    blocked: (reason: string) =>
      `Đơn đang treo (${reason}) — chờ Sale gỡ treo rồi làm tiếp bước này.`,
    queueBadge: (reason: string) => `Treo: ${reason}`,
    /** SPEC §1.4: đơn treo thì chưa in được nhãn. */
    printBlocked: (reason: string) => `Đơn đang tạm giữ (${reason}). Chờ Sale gỡ rồi in nhãn.`,
  },
  cartonsCell: (checked: number, labeled: number, total: number) =>
    `${checked}/${total} đã quét · ${labeled} đã kiểm`,
  action: {
    start: "Bắt đầu kiểm thùng",
    complete: "Hoàn tất kiểm thùng",
    print: "In nhãn",
    printAll: "In nhãn các thùng đã có nhãn",
    /** Nút khi còn thùng chưa có nhãn (thùng nhận thêm sau lúc bắt đầu phiên). */
    printNew: (count: number) => `In nhãn thùng mới (${count})`,
    reprint: "In lại nhãn",
    /** Nhãn LPN (nhãn nhập kho) rách / mất: in lại theo mã LPN rồi quét kiểm (docs 08 §6, 03 §4.1 bước 4). */
    reprintLpn: "In lại nhãn LPN",
    remove: "Loại thùng",
    /** Nút "⋯" của dòng thùng: mọi thao tác của thùng (in / in lại nhãn, loại thùng). */
    more: (lpn: string) => `Thao tác — thùng ${lpn}`,
    dismiss: "Bỏ qua",
  },
  /** WF-04 #7 (docs 08 BR-12): Quản lý kho giao phiên đang làm cho nhân viên kho khác. */
  handOver: {
    action: "Giao phiên cho người khác",
    title: "Giao phiên kiểm thùng",
    description:
      "Người được chọn sẽ làm tiếp phiên này; thùng đã quét và đã kiểm giữ nguyên. Người đang làm không thao tác được nữa.",
    submit: "Giao phiên",
    alreadyHolds: "Người này đang làm phiên này — chọn người khác.",
  },
  /** WF-04 #6: người bấm "Bắt đầu kiểm thùng" không phải người được gán lấy hàng của nhiệm vụ → hỏi lại một lần. */
  startConfirm: {
    title: "Bắt đầu kiểm thùng thay người khác?",
    description: (assignee: string) =>
      `Nhiệm vụ này được giao cho ${assignee}. Bắt đầu kiểm thùng thì bạn là người làm phiên này; người khác chỉ làm tiếp được khi Quản lý kho giao lại.`,
    confirm: "Vẫn bắt đầu",
    cancel: "Quay lại",
  },
  status: {
    starter: "Người bắt đầu",
    startedAt: "Bắt đầu lúc",
    completedAt: "Hoàn tất lúc",
    session: "Phiên kiểm",
    pick: "Lấy hàng",
    you: "Bạn",
    waiting: "Chưa bắt đầu",
    // Object page ERP (backoffice-erp-ui B10–B11)
    profile: "Hồ sơ phiên kiểm thùng",
    lifecycle: "Vòng đời kiểm thùng",
    task: "Nhiệm vụ",
  },
  notice: {
    waitingPick:
      "Chưa lấy hàng xong nên chưa kiểm thùng được. Thùng còn ở khu chờ xuất thì quản lý kho phải chuyển cả tác vụ sang khu xuất hàng trước.",
    viewOnly: "Bạn chỉ có quyền xem phiên kiểm thùng này.",
    readOnlyDone: "Đã kiểm đủ thùng — phiên đã hoàn tất.",
    cancelled: "Đơn đã huỷ — phiên kiểm thùng đã đóng.",
    pendingStart:
      "Bấm Bắt đầu kiểm thùng để nhận đơn này; từ đó chỉ bạn hoặc quản lý kho thao tác tiếp.",
    takenTitle: (name: string) => `${name} đang kiểm thùng đơn này.`,
    takenAnonymous: "Một nhân viên khác đang kiểm thùng đơn này.",
    takenDescription:
      "Bạn chỉ xem được — chỉ người đã bắt đầu phiên hoặc quản lý kho mới thao tác.",
    managerTitle: (name: string) => `${name} đã bắt đầu phiên kiểm thùng này.`,
    managerDescription:
      "Bạn là quản lý kho nên vẫn thao tác được trong phiên này (người bắt đầu không đổi).",
    paymentTitle: "Đơn còn đợt thanh toán phải thu trước khi giao",
    paymentDescription: (amount: string) =>
      `Còn ${amount} phải thu trước khi bàn giao (đợt thu "Trước khi giao"). Vẫn kiểm thùng và hoàn tất bình thường; bước bàn giao sẽ bị từ chối cho tới khi đợt này đã thu. Kế toán lập phiếu thu cho đợt này.`,
    paymentLink: "Xem đợt thanh toán",
    unmeasuredTitle: "SKU chưa có quy cách thùng",
    unmeasuredDescription: (skus: string) =>
      `${skus} chưa khai báo kích thước hoặc khối lượng thùng nên thùng của SKU này chưa kiểm xong và chưa hoàn tất được. Quản lý kho bổ sung quy cách thùng ở màn sản phẩm rồi kiểm lại.`,
    removedTitle: "Có thùng đã bị loại",
    removedDescription: (lpns: string) =>
      `${lpns} nằm trong hàng chờ cất lại để vào khu cách ly (QUARANTINE). Phần thiếu xử lý như thiếu hàng ở bước lấy hàng, hoặc giao một phần nếu đơn cho phép.`,
    refetchFailed: "Không tải lại được dữ liệu mới nhất — đang hiện bản đã tải trước đó.",
  },
  lines: {
    title: "Dòng hàng của đơn",
    description:
      "Số cần giao của đợt này, số thùng của dòng và tiến độ kiểm thùng. Số cái trong thùng là số chuẩn của SKU — không mở thùng đếm.",
    sku: "SKU",
    wanted: "Cần",
    cartons: "Thùng",
    checked: "Đã quét",
    labeled: "Đã kiểm",
    removed: "Đã loại",
    shipped: "Đã vào lô giao",
    labeledUnits: "SL đã kiểm",
    missing: "Còn thiếu",
    done: "Đủ",
  },
  /**
   * Kiểm thùng một bước (SPEC 02/12 §1.1, mục 6): ô trên quét LPN, ô dưới quét mã nhãn vận chuyển. Đạt thì hai ô xoá
   * trắng, không có nút xác nhận. Câu báo hiện ngay dưới ô, không toast.
   */
  pair: {
    title: "Kiểm thùng",
    lpnLabel: "Quét mã LPN",
    lpnPlaceholder: "Quét mã LPN",
    /** Nút xác nhận cạnh ô (như PickLineConfirmCard) — cho người gõ tay, bấm là gửi như Enter. */
    lpnConfirm: "Xác nhận LPN",
    labelConfirm: "Xác nhận nhãn",
    lpnHint: "Ô trên: quét mã LPN trên thùng rồi nhấn Enter. Quét xong, con trỏ nhảy xuống ô dưới.",
    labelLabel: "Quét mã nhãn vận chuyển",
    labelPlaceholder: "Quét mã nhãn vận chuyển",
    labelHintWaiting: "Hãy quét LPN trước.",
    labelHint:
      "Ô dưới: quét mã trên nhãn vận chuyển đã dán rồi nhấn Enter. Quét xong là thùng được kiểm.",
    labelHintNoLabel: "Thùng chưa có nhãn nên chưa quét nhãn được.",
    rescanLpn: "Quét lại LPN",
    done: (lpn: string) => `Thùng ${lpn} đã kiểm xong`,
    alreadyDone: "Thùng này đã kiểm xong",
    /** Mạng chưa thông: ô đã xoá, quét lại là đủ (BE không ghi trùng). */
    notSent: "Chưa gửi được. Quét lại.",
    /** Đơn treo: chưa in được nhãn nên ô dưới khoá (SPEC §1.4). */
    heldLocked: (reason: string) => `Đơn đang tạm giữ (${reason}). Chờ Sale gỡ rồi in nhãn.`,
  },
  scan: {
    title: "Quét LPN từng thùng",
    label: "Quét mã LPN trên thùng",
    placeholder: "Quét hoặc nhập LPN rồi nhấn Enter",
    hint: "Ô quét luôn sẵn sàng nhận mã — dùng máy quét hoặc gõ tay. Thùng phải là thùng đã lấy cho đúng đơn này; quét lại thùng đã kiểm không ghi thêm.",
    checked: (lpn: string) => `Đã kiểm thùng ${lpn}`,
    repeated: (lpn: string) => `Thùng ${lpn} đã kiểm trước đó — không ghi thêm`,
    failedTitle: "Lần quét chưa gửi được",
    failedHint: "Quét lại thùng này khi đã kết nối được máy chủ — quét lại không ghi trùng.",
  },
  cartons: {
    title: "Thùng của đơn",
    description:
      "Mỗi thùng là một kiện giao: Chưa kiểm → Đã quét LPN → Đã kiểm. Kích thước và khối lượng lấy theo quy cách thùng của SKU, không nhập tay.",
    empty: "Phần lấy hàng của nhiệm vụ chưa có thùng nào.",
    colNo: "#",
    colLpn: "LPN",
    colSku: "SKU / lô",
    lotLine: (lot: string) => `Lô ${lot}`,
    colQty: "Số cái",
    colStatus: "Trạng thái",
    colLabel: "Nhãn",
    colLabelCode: "Mã nhãn vận chuyển",
    colSize: "Dài × rộng × cao",
    colWeight: "Khối lượng",
    colShipment: "Lô giao",
    colActions: "Thao tác",
    labelVersion: (version: number) => `v${version}`,
    noLabel: "—",
    sizeCell: (length: string, width: string, height: string) =>
      `${length} × ${width} × ${height} cm`,
    weightCell: (weight: string, dim: string) => `${weight} kg · quy đổi ${dim} kg`,
    notRotatable: "Không xoay",
    removedDamaged: "Hư hỏng",
    removedOrderCancelled: "Đơn huỷ",
    removedRemainderClosed: "Sale đã đóng phần còn lại",
    removalNote: (note: string) => `Ghi chú: ${note}`,
    notReceived: "Chưa quét",
    /** Trạng thái hiện cho người kiểm (SPEC §3), tách từ trạng thái thùng + `labelVerified` + `needsReprint`. */
    phase: {
      toCheck: "Chưa kiểm",
      lpnScanned: "Đã quét LPN — chờ quét nhãn",
      checked: "Đã kiểm",
      reprinted: "Đã in lại — quét lại nhãn",
      needsReprint: "Cần in lại nhãn",
    },
    reprintNow: "In lại",
  },
  /**
   * Bản in cả phiên kiểu phiếu lấy hàng (anh chốt 02/12) — mỗi dòng LPN (trái) | mã nhãn vận chuyển (phải), có QR +
   * Code 128. Nhãn 100 × 150 từng thùng vẫn giữ.
   */
  sheet: {
    action: "In toàn bộ",
    title: "Phiếu kiểm thùng",
    description:
      "Mỗi dòng một thùng: bên trái là mã LPN, bên phải là mã nhãn vận chuyển cần quét; mỗi mã có QR và Code 128.",
    generate: "Tạo file in",
    regenerate: "Tạo lại",
    printNow: "In",
    download: "Tải xuống",
    close: "Đóng",
    preview: "Xem trước phiếu kiểm thùng",
    fallbackFile: "phieu-kiem-thung.pdf",
  },
  remove: {
    title: (lpn: string) => `Loại thùng ${lpn}`,
    description:
      "Thùng hư hỏng bên ngoài (móp, rách, ướt) bị loại khỏi đơn; thùng vào hàng chờ cất lại và được cất nguyên thùng vào khu cách ly (QUARANTINE). Phần thiếu xử lý như thiếu hàng. Nhãn giao (nếu có) bị huỷ.",
    note: "Ghi chú tình trạng thùng",
    notePlaceholder: "Vd: móp góc, rách băng keo, thấm nước",
    noteHint: "Không bắt buộc; người cất thùng vào khu cách ly sẽ đọc ghi chú này.",
    submit: "Loại thùng",
  },
  reprint: {
    title: (lpn: string) => `In lại nhãn thùng ${lpn}`,
    description: (version: number) =>
      `Nhãn đang dán (v${version}) sẽ vô hiệu; hệ thống tạo nhãn phiên bản ${version + 1} theo quy cách thùng hiện tại. Nhãn LPN giữ nguyên.`,
    submit: "In lại nhãn",
    /** Lý do in lại — không bắt buộc (SPEC §1.3, `reason`). */
    reasonLabel: "Lý do (không bắt buộc)",
    reasonNone: "Không ghi lý do",
    reasonNote: "Sau khi in lại, thùng phải quét lại LPN và nhãn mới.",
    reasons: {
      TORN: "Nhãn rách",
      LOST: "Nhãn mất",
      UNREADABLE: "Mã không đọc được",
      SPEC_CHANGED: "Đổi quy cách thùng",
      OTHER: "Lý do khác",
    },
  },
  labels: {
    title: "Nhãn giao hàng",
    descriptionAll:
      "Nhãn giao hàng của mọi thùng đã có nhãn chưa vào lô giao — một trang 100 × 150 mm mỗi thùng.",
    descriptionLpns: (lpns: string) =>
      `Nhãn giao hàng của thùng ${lpns} — một trang 100 × 150 mm mỗi thùng.`,
    preview: "Xem trước nhãn giao hàng",
    generate: "Tạo file nhãn",
    regenerate: "Tạo lại",
    generating: "Đang tạo nhãn…",
    printNow: "In nhãn",
    download: "Tải xuống",
    close: "Đóng",
    stickHint: "In xong, dán nhãn lên thùng cạnh nhãn LPN.",
  },
  complete: {
    title: "Hoàn tất kiểm thùng",
    description:
      "Các thùng đã kiểm chưa vào lô giao sẽ gom thành một lô giao Sẵn sàng giao để bàn giao; mã lô giao hiện ngay sau khi hoàn tất.",
    modeFull: "Đủ thùng cả đơn",
    modeFullHint: "Mọi thùng đã kiểm hoặc đã loại, và đủ số cái của đợt giao.",
    modePartial: "Giao một phần",
    modePartialHint:
      "Giao trước các thùng đã kiểm; phần còn lại kiểm tiếp khi thùng được lấy bổ sung. Cần Sale cho phép giao một phần.",
    fullBlocked: (count: number) => `Còn ${count} dòng chưa đủ thùng — chỉ giao được một phần.`,
    partialUnavailable: "Đủ thùng rồi nên không cần giao một phần.",
    note: "Lý do giao một phần",
    notePlaceholder: "Vd: thùng hư hỏng đã loại, khách đồng ý nhận trước",
    pendingTitle: "Còn thùng chưa kiểm xong",
    pendingDescription: (lpns: string) =>
      `Quét LPN và nhãn vận chuyển của ${lpns} (hoặc loại thùng) trước khi hoàn tất.`,
    nothingTitle: "Chưa có thùng nào đã kiểm",
    nothingDescription:
      "Kiểm xong ít nhất một thùng (quét LPN và nhãn vận chuyển) để có gì mà giao.",
    missingTitle: "Dòng còn thiếu",
    missingLine: (sku: string, labeled: number, wanted: number) =>
      `${sku}: ${labeled}/${wanted} cái đã kiểm`,
    submitFull: "Hoàn tất kiểm thùng",
    submitPartial: "Giao một phần",
    resultTitle: "Đã tạo lô giao",
    resultCartons: (count: number) => `${count} thùng`,
    resultFull: "Đã kiểm đủ thùng — đơn đã đóng gói.",
    resultPartial:
      "Đã giao một phần — phiên kiểm vẫn đang mở; phần còn lại kiểm tiếp khi thùng được lấy bổ sung.",
    resultLoading: "Đang tải lô giao vừa tạo…",
    // Bước tiếp theo ngay trong hộp kết quả (S15-2): lập kế hoạch xếp xe cho lô vừa tạo
    planLoad: "Lập kế hoạch xếp xe",
    close: "Đóng",
  },
  shipments: {
    title: "Lô giao đã tạo",
    description:
      "Mỗi lần hoàn tất tạo một lô giao; lập kế hoạch xe và bàn giao ở màn Xếp xe & bàn giao.",
    code: "Mã lô giao",
    status: "Trạng thái",
    cartons: "Số thùng",
    readyAt: "Sẵn sàng lúc",
    partial: "Giao một phần",
  },
  field: {
    unknown: "—",
  },
} as const;

export const CARTON_CHECK_TOAST_MESSAGES = {
  started: "Đã bắt đầu kiểm thùng đơn này",
  handedOver: "Đã giao phiên kiểm thùng cho người khác",
  labeled: "Đã phát nhãn cho các thùng",
  reprinted: "Đã in lại nhãn — nhãn cũ vô hiệu",
  removed: "Đã loại thùng — thùng chờ cất vào khu cách ly",
  shipped: "Đã tạo lô giao",
  shippedPartial: "Đã giao một phần — phần còn lại kiểm tiếp khi thùng được lấy bổ sung",
  packed: "Đã kiểm đủ thùng — đơn đã đóng gói",
} as const;

/** Lỗi nhập ở form quét / loại thùng / hoàn tất — hiện inline dưới ô. */
export const CARTON_CHECK_FIELD_MESSAGES = {
  lpnRequired: "Nhập hoặc quét mã LPN",
  lpnTooLong: `LPN tối đa ${CARTON_CHECK_LIMITS.lpnMax} ký tự`,
  labelCodeRequired: "Quét mã trên nhãn vận chuyển",
  labelCodeTooLong: `Mã nhãn tối đa ${CARTON_CHECK_LIMITS.labelCodeMax} ký tự`,
  noteRequired: "Ghi lý do giao một phần",
  noteTooLong: `Tối đa ${CARTON_CHECK_LIMITS.noteMax} ký tự`,
} as const;

/**
 * BE `errorCode` (4C-6) → câu tiếng Việt. `VALIDATION_FAILED` và các mã có ngữ cảnh riêng (`CARTON_NOT_CHECKED`,
 * `CARTON_SPEC_UNMEASURED`) xử lý ở `carton-check-errors.ts`.
 */
export const CARTON_CHECK_ERROR_MESSAGES = {
  // 404: task không có (kho ngoài phạm vi trả 403 OUT_OF_DATA_SCOPE, không phải 404)
  NOT_FOUND: "Không tìm thấy nhiệm vụ kiểm thùng. Dữ liệu đã được tải lại.",
  PACKING_NOT_READY:
    "Chưa lấy hàng xong — kiểm thùng chỉ bắt đầu khi mọi thùng đã ở khu xuất hàng. Thùng ở khu chờ xuất thì quản lý kho phải chuyển cả tác vụ sang khu xuất hàng.",
  PACKING_TAKEN:
    "Phiên kiểm thùng này do nhân viên khác bắt đầu — chỉ người bắt đầu hoặc quản lý kho thao tác tiếp.",
  PACK_STATE_CONFLICT: "Phiên kiểm thùng đã đổi, chưa làm được. Đã tải lại.",
  // Chỉ khi BE không gửi `details.holdReason`: câu theo từng lý do ở `CARTON_CHECK_HOLD_ERROR_MESSAGES`
  PACK_ORDER_ON_HOLD:
    "Đơn đang treo nên chưa kiểm xong thùng hoặc hoàn tất kiểm thùng được — hỏi Sale gỡ treo (kèm ghi chú) rồi làm tiếp.",
  CARTON_NOT_IN_TASK:
    "Thùng này không thuộc phần lấy hàng của đơn, hoặc LPN không đọc đúng. Không ghi gì — báo quản lý kho kiểm lại phần lấy hàng và tồn kho.",
  PACKAGE_SHIPPED: "Thùng đã nằm trong lô giao nên không loại khỏi đơn được.",
  PACKING_INCOMPLETE:
    "Chưa kiểm đủ thùng: còn thùng chưa kiểm, hoặc thiếu thùng so với đơn. Kiểm hoặc loại hết thùng còn lại, hoặc chọn giao một phần và ghi lý do.",
  // Đơn chưa được Sale cho phép giao một phần: kho không tự quyết
  PACK_PARTIAL_NOT_ALLOWED:
    "Đơn chưa được phép giao một phần — kiểm đủ mọi thùng, hoặc nhờ Sale bật cho phép giao một phần trên đơn.",
  PACK_NOTHING_TO_SHIP: "Chưa có thùng nào đã kiểm đang chờ vào lô giao.",
  OUT_OF_DATA_SCOPE: "Đơn này thuộc kho ngoài phạm vi bạn được thao tác.",
  ORDER_CANCELLED: "Đơn hàng đã huỷ nên phiên kiểm thùng đã đóng.",
} as const;

/**
 * Mã lỗi quét nhãn vận chuyển (SPEC 02/12 §1.2, mục 6) không cần dữ kiện kèm theo. Anh chốt 02/12: nhãn ở ô dưới phải là
 * nhãn của ĐÚNG thùng vừa quét (không đổi chỗ), mã thiếu `-V<n>` coi như bản mới nhất → không có
 * `LABEL_SKU_MISMATCH`, `LABEL_ALREADY_BOUND`, `LABEL_VERSION_MISSING`.
 */
export const CARTON_LABEL_SCAN_ERROR_MESSAGES = {
  LABEL_SCANNED_AS_LPN: "Đây là nhãn vận chuyển. Ô trên quét mã LPN.",
  LPN_SCANNED_AS_LABEL: "Đây là mã LPN. Ô dưới quét mã nhãn vận chuyển.",
  LABEL_NOT_IN_SESSION: "Nhãn này không thuộc đơn này.",
  LABEL_CARTON_REMOVED: "Thùng đã loại",
  LABEL_REPRINT_NEEDED: "Thùng này cần in lại nhãn",
  LPN_NOT_SCANNED_FIRST: "Hãy quét LPN trước",
  PACKING_SESSION_COMPLETED: "Phiên kiểm đã xong — quét nhãn mới khi xếp xe",
  LABEL_NOT_PRINTED: "Thùng chưa có nhãn. Bấm In nhãn.",
} as const;

/** Câu có dữ kiện từ `details` / `fieldErrors` của BE; thiếu dữ kiện thì câu chung (không bịa số). */
export const CARTON_LABEL_SCAN_DETAIL_MESSAGES = {
  LABEL_VOIDED: {
    withVersions: (oldVersion: string, currentVersion: string) =>
      `Nhãn cũ (v${oldVersion}). Dùng nhãn mới v${currentVersion}, bóc nhãn cũ.`,
    withCurrent: (currentVersion: string) =>
      `Nhãn cũ. Dùng nhãn mới v${currentVersion}, bóc nhãn cũ.`,
    generic: "Nhãn cũ. Dùng nhãn mới, bóc nhãn cũ.",
  },
  LABEL_NOT_FOR_CARTON: {
    withLpn: (lpn: string) => `Nhãn của thùng khác (thùng ${lpn}).`,
    generic: "Nhãn của thùng khác.",
  },
} as const;

/** Lý do in lại nhãn (BE `reason`, SPEC §1.3). */
export const CARTON_LABEL_REPRINT_REASONS = [
  "TORN",
  "LOST",
  "UNREADABLE",
  "SPEC_CHANGED",
  "OTHER",
] as const;

/**
 * `PACK_ORDER_ON_HOLD` (409, WF4-K2) theo lý do treo BE gửi trong `details.holdReason`: nói lý do và AI gỡ — kiểm xong thùng và
 * hoàn tất chờ Sale gỡ treo (CREDIT do người duyệt công nợ quyết). Lý do lạ → câu chung.
 */
export const CARTON_CHECK_HOLD_ERROR_MESSAGES = {
  ADDRESS:
    "Đơn đang treo vì địa chỉ giao chưa đúng nên chưa kiểm xong thùng hoặc hoàn tất được — Sale liên hệ khách sửa địa chỉ rồi gỡ treo, sau đó làm tiếp. Vẫn quét kiểm được.",
  PAYMENT:
    "Đơn đang treo vì vướng thanh toán nên chưa kiểm xong thùng hoặc hoàn tất được — Sale xử lý với khách rồi gỡ treo, sau đó làm tiếp. Vẫn quét kiểm được.",
  INVENTORY:
    "Đơn đang treo vì thiếu hàng hoặc có thùng bị loại nên chưa kiểm xong thùng hoặc hoàn tất được — Sale quyết với khách (cho giao một phần hoặc gỡ treo), sau đó làm tiếp. Vẫn quét kiểm được.",
  CUSTOMER:
    "Đơn đang treo chờ khách xác nhận thay đổi nên chưa kiểm xong thùng hoặc hoàn tất được — Sale gỡ treo khi khách xác nhận, sau đó làm tiếp. Vẫn quét kiểm được.",
  FRAUD:
    "Đơn đang treo vì nghi ngờ gian lận nên chưa kiểm xong thùng hoặc hoàn tất được — Sale gỡ treo sau khi xác minh, sau đó làm tiếp. Vẫn quét kiểm được.",
  OTHER:
    "Đơn đang treo (lý do khác, xem ghi chú của Sale) nên chưa kiểm xong thùng hoặc hoàn tất được — hỏi Sale gỡ treo rồi làm tiếp. Vẫn quét kiểm được.",
  CREDIT:
    "Đơn đang treo chờ duyệt công nợ nên chưa kiểm xong thùng hoặc hoàn tất được — người duyệt công nợ xử lý xong thì làm tiếp. Vẫn quét kiểm được.",
  DELIVERY_FAILED:
    "Đơn đang treo vì giao thất bại (đơn cũ) nên chưa kiểm xong thùng hoặc hoàn tất được — hỏi Sale xử lý. Vẫn quét kiểm được.",
} as const satisfies Partial<Record<(typeof ORDER_HOLD_REASONS)[number], string>>;

/** Nhãn lý do treo để hiện ở banner / hàng chờ — dùng chung nhãn của màn đơn hàng; mã lạ → câu chung. */
export function cartonCheckHoldReasonLabel(reason: string): string {
  return Object.hasOwn(ORDER_HOLD_REASON_LABELS, reason)
    ? ORDER_HOLD_REASON_LABELS[reason as keyof typeof ORDER_HOLD_REASON_LABELS]
    : CARTON_CHECK_UI_LABELS.hold.unknownReason;
}

/** `CARTON_NOT_CHECKED` đổi nghĩa theo thao tác: kiểm xong cần thùng đã quét LPN; in / in lại nhãn cần thùng đã kiểm. */
export const CARTON_NOT_CHECKED_MESSAGES = {
  label: "Thùng chưa được quét kiểm — quét LPN của thùng trước khi quét nhãn vận chuyển.",
  print: "Chỉ thùng đã kiểm mới có nhãn giao hàng để in.",
  reprint: "Chỉ thùng đã kiểm mới in lại nhãn được.",
  generic: "Thao tác này chỉ áp dụng cho thùng đã quét kiểm hoặc đã kiểm xong.",
} as const;

/** `CARTON_SPEC_UNMEASURED` (BR-07). `{skus}` = các SKU BE nêu trong `fieldErrors`. */
export const CARTON_SPEC_UNMEASURED_MESSAGES = {
  withSkus: (skus: string) =>
    `${skus} chưa khai báo kích thước hoặc khối lượng thùng nên chưa kiểm xong được. Quản lý kho bổ sung quy cách thùng của SKU rồi kiểm lại.`,
  generic:
    "SKU của thùng chưa khai báo kích thước hoặc khối lượng thùng nên chưa kiểm xong được. Quản lý kho bổ sung quy cách thùng của SKU rồi kiểm lại.",
} as const;

/**
 * Phản hồi của BE sai hợp đồng (zod parse lỗi): BE có thể ĐÃ ghi thao tác, nên phiên được tải lại để xem kết quả thật.
 */
export const CARTON_CHECK_INVALID_RESPONSE_MESSAGE =
  "Máy chủ trả dữ liệu sai định dạng — thao tác có thể đã được ghi. Phiên đã được tải lại, kiểm tra trước khi thao tác tiếp.";

/** Mã lỗi nghiệp vụ kiểm thùng — dữ liệu phiên đã đổi ở nơi khác thì tải lại (xem `carton-check-errors.ts`). */
export const CARTON_CHECK_STALE_ERROR_CODES = [
  "PACK_ORDER_ON_HOLD",
  "PACKING_NOT_READY",
  "PACKING_TAKEN",
  "PACK_STATE_CONFLICT",
  "CARTON_NOT_CHECKED",
  "PACKAGE_SHIPPED",
  "PACKING_INCOMPLETE",
  "PACK_NOTHING_TO_SHIP",
  "ORDER_CANCELLED",
  // Mục 6: nhãn / thùng đã đổi ở nơi khác (nhãn in lại, thùng loại) → tải lại phiên
  "LABEL_VOIDED",
  "LABEL_CARTON_REMOVED",
  "LABEL_NOT_PRINTED",
  "LABEL_REPRINT_NEEDED",
  "PACKING_SESSION_COMPLETED",
] as const;

/** Tên field BE (`FieldError.field`) của `VALIDATION_FAILED` → câu tiếng Việt. */
export const CARTON_CHECK_VALIDATION_FIELD_MESSAGES = {
  lpn: CARTON_CHECK_FIELD_MESSAGES.lpnRequired,
  lpns: `Chọn tối đa ${CARTON_CHECK_LIMITS.selectionMax} thùng mỗi lần.`,
  assignedUserId: "Chọn một nhân viên kho đang hoạt động của kho này.",
  note: CARTON_CHECK_FIELD_MESSAGES.noteRequired,
} as const;
