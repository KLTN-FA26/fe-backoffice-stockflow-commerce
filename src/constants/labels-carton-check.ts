/**
 * Trạm kiểm thùng (docs 08, BE 4C-6) — nhãn, thông báo và lỗi tiếng Việt.
 *
 * `constants/` là tầng thấp nhất: không import gì ngoài chính nó. Mã lỗi lấy nguyên văn từ BE `ErrorCode.java`; BE
 * chỉ trả message tiếng Anh không ổn định nên FE không hiển thị chuỗi đó.
 */

import { ORDER_HOLD_REASON_LABELS, type ORDER_HOLD_REASONS } from "./labels-order";
import { CARTON_CHECK_LIMITS } from "./numbers";

/**
 * Tên gọi bộ nhãn vận chuyển của phiên kiểm thùng trên các nút (anh chốt 05/12/2026: "In / Xem / Tải nhãn thùng"; không
 * dùng "mã vận đơn" vì trang chuyến đã có "Mã vận đơn" = số vận đơn của chuyến, docs 09 BR-23). Đổi tên chỉ cần sửa dòng này.
 */
const LABEL_SET_NOUN = "nhãn thùng";
/** Cùng tên, viết hoa chữ đầu (đầu câu). */
const LABEL_SET_NOUN_CAP = LABEL_SET_NOUN.charAt(0).toUpperCase() + LABEL_SET_NOUN.slice(1);

export const CARTON_CHECK_UI_LABELS = {
  /** Mục menu bên trái. */
  navTitle: "Kiểm thùng",
  queueTitle: "Hàng chờ kiểm thùng",
  queueSubtitle:
    "Đơn đã lấy hàng xong, thùng đã ở khu xuất hàng; đơn vừa thao tác ở trên cùng. Mở một đơn để in bộ mẫu in rồi bấm Đã kiểm thùng.",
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
    statusSearch: "Tìm trạng thái…",
    statusEmpty: "Không có trạng thái phù hợp.",
    // Ô tìm kiếm chính (BE `search`: mã nhiệm vụ, số đơn, LPN hoặc mã nhãn của thùng)
    searchPlaceholder: "Tìm mã nhiệm vụ, mã đơn hoặc LPN thùng…",
    summarySearch: "Tìm kiếm chính",
    searchNoMatchTitle: (term: string) => `Không tìm thấy đơn nào khớp “${term}”`,
    searchNoMatchDescription: "Kiểm tra lại mã nhiệm vụ, mã đơn hoặc LPN thùng, hoặc bỏ tìm kiếm.",
    columnSearch: (label: string) => `Tìm theo ${label.toLocaleLowerCase("vi")}…`,
    summaryColumnSearch: "Tìm trong cột",
    pageScope: "Lọc trong trang đang xem",
    warehouseLoadFailed: "Không tải được danh sách kho.",
  },
  statusFilter: {
    QUEUED: "Đang chờ",
    PENDING: "Chờ bắt đầu",
    IN_PROGRESS: "Đang kiểm thùng",
    COMPLETED: "Đã kiểm xong",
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
   * Đơn đang treo (BE `PACK_ORDER_ON_HOLD`, WF4-K2; docs 08 §6): vẫn bắt đầu kiểm và loại thùng hỏng được; in bộ mẫu in /
   * nhãn và "Đã kiểm thùng" bị chặn tới khi Sale gỡ treo (kèm ghi chú).
   */
  hold: {
    banner: (reason: string) => `Đơn treo – ${reason} – chờ Sale gỡ treo`,
    bannerDescription:
      "Vẫn bắt đầu kiểm và loại thùng hỏng được. In bộ mẫu in và Đã kiểm thùng tạm dừng tới khi Sale gỡ treo (kèm ghi chú).",
    /** Nhãn lý do khi BE gửi mã mà FE chưa biết. */
    unknownReason: "chưa rõ lý do",
    /** Chữ nhỏ cạnh nút bị tắt vì đơn treo. */
    blocked: (reason: string) =>
      `Đơn đang treo (${reason}) — chờ Sale gỡ treo rồi làm tiếp bước này.`,
    queueBadge: (reason: string) => `Treo: ${reason}`,
    /** SPEC §1.4: đơn treo thì chưa in được nhãn. */
    printBlocked: (reason: string) => `Đơn đang tạm giữ (${reason}). Chờ Sale gỡ rồi in nhãn.`,
  },
  cartonsCell: (labeled: number, total: number) => `${labeled}/${total} đã kiểm`,
  action: {
    start: "Bắt đầu kiểm thùng",
    /** SPEC 04/12 §6.1: thay "Hoàn tất kiểm thùng". */
    complete: "Đã kiểm thùng",
    /**
     * Bộ nhãn vận chuyển của phiên (nhãn 100 × 150 mm + bảng "In toàn bộ", một PDF) — tên gọi ở `LABEL_SET_NOUN`.
     */
    createSet: `Tạo ${LABEL_SET_NOUN}`,
    printSet: `In ${LABEL_SET_NOUN}`,
    viewSet: `Xem ${LABEL_SET_NOUN}`,
    /** Đã cũ (thùng thêm / bị loại / nhãn in lại sau lần in gần nhất): tạo lại rồi mới "Đã kiểm thùng". */
    recreateSet: `Tạo lại ${LABEL_SET_NOUN}`,
    /** Mục trong ▾ "Tạo lại nhãn thùng" khi chưa cũ: tắt kèm lý do. */
    recreateSetIdle: `Chỉ mở khi ${LABEL_SET_NOUN} đã cũ`,
    /** Chữ (tên truy cập) của nút ▾ dính liền nút chính ở góc phải trên. */
    printMore: "Thao tác khác",
    /** "In toàn bộ" trong ▾ của góc phải trên (bảng LPN ↔ mã nhãn). */
    printSheet: "In toàn bộ (bảng LPN ↔ mã nhãn)",
    printHistory: (count: number) => `Lịch sử in (${count} lần)`,
    /** Tải về máy (PDF mở ở tab mới khi bấm In; tải về nằm trong ▾ — anh chốt 05/12/2026). */
    downloadSet: `Tải ${LABEL_SET_NOUN}`,
    downloadSheet: "Tải PDF In toàn bộ",
    planLoad: "Lập kế hoạch xếp xe",
    backToOrder: (orderNumber: string) => `Về đơn ${orderNumber}`,
    openShipment: (code: string) => `Mở lô giao ${code}`,
    /** Gợi ý khi di chuột lên nút in / xem / tải đã tắt vì mọi thùng đã bàn giao (anh chốt 05/12/2026). */
    handedOverTooltip: "Đơn đã giao cho khách",
    /** Chip sau khi kiểm xong, cạnh nút chính. */
    doneChip: (time: string) => `Đã kiểm thùng ${time}`,
    print: "In nhãn",
    printAll: "In nhãn các thùng đã có nhãn",
    /** Nút khi còn thùng chưa có nhãn (thùng nhận thêm sau lúc bắt đầu phiên). */
    printNew: (count: number) => `In nhãn thùng mới (${count})`,
    reprint: "In lại nhãn",
    /** Nhãn LPN (nhãn nhập kho) rách / mất: in lại theo mã LPN (docs 08 §6, 03 §4.1 bước 4). */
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
      "Người được chọn sẽ làm tiếp phiên này; thùng đã kiểm giữ nguyên. Người đang làm không thao tác được nữa.",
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
    labeled: "Đã kiểm",
    removed: "Đã loại",
    shipped: "Đã vào lô giao",
    /** Số cái trong các thùng chưa loại của dòng (tính từ thùng, không từ `labeledUnits` của BE). */
    cartonUnits: "SL trong thùng",
    missing: "Còn thiếu",
    done: "Đủ",
  },
  /**
   * "Thử quét" (SPEC 04/12 §6.1; BE `GET /tasks/{id}/scan-preview`): chỉ cho biết mã là gì, KHÔNG ghi gì. Kết quả là MỘT
   * dòng ngắn dưới ô, không toast.
   */
  tryScan: {
    title: "Thử quét",
    label: "Quét hoặc nhập mã",
    placeholder: "LPN hoặc mã nhãn",
    hint: "Chỉ xem mã là gì, không ghi gì.",
    confirm: "Thử",
    /** Mạng chưa thông: quét lại là đủ (không ghi gì nên không sợ trùng). */
    notSent: "Chưa gửi được. Quét lại.",
    unknown: "Không nhận ra mã",
    notInSession: "Không thuộc phiên này",
    removed: "Thùng đã loại",
    inSession: "phiên này",
    lpn: "LPN",
    carton: (packageNo: number) => `thùng C${packageNo}`,
    order: (orderNumber: string) => `đơn ${orderNumber}`,
    labelPlain: "Nhãn",
    labelCode: (packageNo: number, version: number) => `Nhãn C${packageNo}-V${version}`,
    labelLatest: "mới nhất",
    labelOld: (scanned: number) => `Nhãn cũ v${scanned}`,
    labelOldLatest: (latest: number) => `mới nhất v${latest}`,
  },
  cartons: {
    title: "Thùng của đơn",
    description:
      "Mỗi thùng là một kiện giao: Chưa kiểm → Đã kiểm. Kích thước và khối lượng lấy theo quy cách thùng của SKU, không nhập tay.",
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
    /** Trạng thái hiện cho người kiểm (SPEC 04/12 §6.1), tách từ trạng thái thùng + `needsReprint`. */
    phase: {
      toCheck: "Chưa kiểm",
      checked: "Đã kiểm",
      needsReprint: "Cần in lại nhãn",
    },
  },
  /** "In bộ mẫu in" (SPEC 04/12 §6.1): một PDF = mọi nhãn 100 × 150 mm của phiên + bảng "In toàn bộ". */
  printSet: {
    /** Dòng dưới nút chính ở góc phải trên: mẫu in hiện tại tạo lúc nào, ai tạo, đã in mấy lần. */
    createdLine: (time: string, name: string | null | undefined, count: number) =>
      [`Tạo lúc ${time}`, name, `đã in ${count} lần`].filter(Boolean).join(" · "),
    /** "Đã kiểm thùng" tắt vì chưa tạo / mẫu cũ. */
    completeAfterCreate: `"Đã kiểm thùng" mở sau khi tạo ${LABEL_SET_NOUN}`,
    completeAfterRecreate: `${LABEL_SET_NOUN_CAP} đã cũ — "Đã kiểm thùng" mở sau khi tạo lại ${LABEL_SET_NOUN}`,
    history: {
      title: `Lịch sử in ${LABEL_SET_NOUN}`,
      description: `Mỗi lần in, xem hay tải ${LABEL_SET_NOUN} đều được ghi: ai, lúc nào, bao nhiêu nhãn.`,
      when: "Lúc in",
      who: "Người in",
      count: "Số nhãn",
      unknown: "—",
      empty: "Chưa in lần nào.",
      close: "Đóng",
    },
    title: "Bộ mẫu in",
    description: "Nhãn từng thùng và bảng In toàn bộ trong một file.",
    generate: "Tạo file in",
    regenerate: "Tạo lại",
    printNow: "In",
    download: "Tải xuống",
    close: "Đóng",
    preview: "Xem trước bộ mẫu in",
    fallbackFile: "bo-mau-in.pdf",
    /** Dòng dưới nút: lần in gần nhất của phiên (BE `printSet`). */
    printedLine: (time: string, name: string | null | undefined) =>
      name ? `Đã in ${time} · ${name}` : `Đã in ${time}`,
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
    reasonNote: "Sau khi in lại, in nhãn mới rồi dán.",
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
    title: "Đã kiểm thùng",
    description:
      "Các thùng chưa vào lô giao sẽ gom thành một lô giao Sẵn sàng giao để bàn giao; mã lô giao hiện ngay sau khi xong.",
    modeFull: "Đủ thùng cả đơn",
    modeFullHint: "Đủ số cái của đợt giao.",
    modePartial: "Giao một phần",
    modePartialHint:
      "Giao trước các thùng đang có; phần còn lại kiểm tiếp khi thùng được lấy bổ sung. Cần Sale cho phép giao một phần.",
    fullBlocked: (count: number) => `Còn ${count} dòng chưa đủ thùng — chỉ giao được một phần.`,
    partialUnavailable: "Đủ thùng rồi nên không cần giao một phần.",
    note: "Lý do giao một phần",
    notePlaceholder: "Vd: thùng hư hỏng đã loại, khách đồng ý nhận trước",
    pendingTitle: "Còn thùng cần in lại nhãn",
    pendingDescription: (lpns: string) => `In nhãn của ${lpns} (hoặc loại thùng) trước.`,
    nothingTitle: "Chưa có thùng nào để giao",
    nothingDescription: "Cần ít nhất một thùng chưa loại.",
    missingTitle: "Dòng còn thiếu",
    missingLine: (sku: string, units: number, wanted: number) => `${sku}: ${units}/${wanted} cái`,
    /** Dòng nhỏ dưới nút "Đã kiểm thùng" khi nút tắt (SPEC 04/12 §6.1; `PACK_PRINT_SET_NOT_PRINTED` / `LABEL_REPRINT_NEEDED`). */
    blockedNotPrinted: "Chưa in bộ mẫu in",
    blockedReprint: (count: number) => `Còn ${count} thùng cần in lại nhãn`,
    /** Thùng nhận thêm chưa có nhãn (BE `LABEL_NOT_PRINTED`) — SPEC không nêu dòng này; câu ngắn cùng kiểu. */
    blockedNoLabel: (count: number) => `Còn ${count} thùng chưa có nhãn`,
    submitFull: "Đã kiểm thùng",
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
  scanCodeRequired: "Nhập hoặc quét mã",
  scanCodeTooLong: `Mã tối đa ${CARTON_CHECK_LIMITS.scanCodeMax} ký tự`,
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
  PACK_NOTHING_TO_SHIP: "Chưa có thùng nào đang chờ vào lô giao.",
  // BE-1 (04/12/2026): "Đã kiểm thùng" cần bộ mẫu in đã in một lần; thùng còn chờ in nhãn (lần đầu, in lại, nhãn kiểu cũ)
  PACK_PRINT_SET_NOT_PRINTED: "Chưa in bộ mẫu in.",
  // Anh chốt 05/12/2026: thùng thêm / bị loại / nhãn in lại sau lúc tạo mẫu in → tạo lại mẫu in rồi mới "Đã kiểm thùng"
  PACK_PRINT_SET_STALE: `${LABEL_SET_NOUN_CAP} đã cũ (có thùng thêm, bị loại hoặc nhãn in lại). Tạo lại ${LABEL_SET_NOUN}.`,
  // Không còn thùng nào có nhãn để in (câu cũ "Bấm In nhãn." gây hiểu nhầm khi thùng đã có nhãn)
  LABEL_NOT_PRINTED: "Chưa có thùng nào có nhãn để in.",
  LABEL_REPRINT_NEEDED: "Còn thùng cần in lại nhãn.",
  OUT_OF_DATA_SCOPE: "Đơn này thuộc kho ngoài phạm vi bạn được thao tác.",
  ORDER_CANCELLED: "Đơn hàng đã huỷ nên phiên kiểm thùng đã đóng.",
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
    "Đơn đang treo vì địa chỉ giao chưa đúng nên chưa in nhãn hoặc Đã kiểm thùng được — Sale liên hệ khách sửa địa chỉ rồi gỡ treo, sau đó làm tiếp.",
  PAYMENT:
    "Đơn đang treo vì vướng thanh toán nên chưa in nhãn hoặc Đã kiểm thùng được — Sale xử lý với khách rồi gỡ treo, sau đó làm tiếp.",
  INVENTORY:
    "Đơn đang treo vì thiếu hàng hoặc có thùng bị loại nên chưa in nhãn hoặc Đã kiểm thùng được — Sale quyết với khách (cho giao một phần hoặc gỡ treo), sau đó làm tiếp.",
  CUSTOMER:
    "Đơn đang treo chờ khách xác nhận thay đổi nên chưa in nhãn hoặc Đã kiểm thùng được — Sale gỡ treo khi khách xác nhận, sau đó làm tiếp.",
  FRAUD:
    "Đơn đang treo vì nghi ngờ gian lận nên chưa in nhãn hoặc Đã kiểm thùng được — Sale gỡ treo sau khi xác minh, sau đó làm tiếp.",
  OTHER:
    "Đơn đang treo (lý do khác, xem ghi chú của Sale) nên chưa in nhãn hoặc Đã kiểm thùng được — hỏi Sale gỡ treo rồi làm tiếp.",
  CREDIT:
    "Đơn đang treo chờ duyệt công nợ nên chưa in nhãn hoặc Đã kiểm thùng được — người duyệt công nợ xử lý xong thì làm tiếp.",
  DELIVERY_FAILED:
    "Đơn đang treo vì giao thất bại (đơn cũ) nên chưa in nhãn hoặc Đã kiểm thùng được — hỏi Sale xử lý.",
} as const satisfies Partial<Record<(typeof ORDER_HOLD_REASONS)[number], string>>;

/** Nhãn lý do treo để hiện ở banner / hàng chờ — dùng chung nhãn của màn đơn hàng; mã lạ → câu chung. */
export function cartonCheckHoldReasonLabel(reason: string): string {
  return Object.hasOwn(ORDER_HOLD_REASON_LABELS, reason)
    ? ORDER_HOLD_REASON_LABELS[reason as keyof typeof ORDER_HOLD_REASON_LABELS]
    : CARTON_CHECK_UI_LABELS.hold.unknownReason;
}

/** `CARTON_NOT_CHECKED` (BE cũ): in / in lại nhãn chỉ áp dụng cho thùng đã kiểm. */
export const CARTON_NOT_CHECKED_MESSAGES = {
  print: "Chỉ thùng đã kiểm mới có nhãn giao hàng để in.",
  reprint: "Chỉ thùng đã kiểm mới in lại nhãn được.",
  generic: "Thao tác này chỉ áp dụng cho thùng đã kiểm.",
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
  // BE-1 (04/12/2026): bộ mẫu in / nhãn đã đổi ở nơi khác (in lại, thùng loại, người khác vừa in) → tải lại phiên
  "PACK_PRINT_SET_NOT_PRINTED",
  "PACK_PRINT_SET_STALE",
  "LABEL_NOT_PRINTED",
  "LABEL_REPRINT_NEEDED",
] as const;

/** Tên field BE (`FieldError.field`) của `VALIDATION_FAILED` → câu tiếng Việt. */
export const CARTON_CHECK_VALIDATION_FIELD_MESSAGES = {
  lpn: CARTON_CHECK_FIELD_MESSAGES.lpnRequired,
  lpns: `Chọn tối đa ${CARTON_CHECK_LIMITS.selectionMax} thùng mỗi lần.`,
  assignedUserId: "Chọn một nhân viên kho đang hoạt động của kho này.",
  note: CARTON_CHECK_FIELD_MESSAGES.noteRequired,
} as const;
