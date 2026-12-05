/**
 * Nhãn + câu lỗi của màn lấy hàng theo dòng (SCRUM-267, báo thiếu / phân bổ lại BE PR #147) — tách khỏi
 * `labels.ts` cho gọn. Câu lỗi viết lại từ `messages_vi.properties` của BE, kèm giá trị đúng của dòng để
 * người lấy hàng biết sửa thế nào.
 */

/** Phiếu lấy hàng — BE `GET /fulfillment/tasks/{taskId}/pick-sheet` (PDF A4, mẫu SF-KHO-04). */
export const PICK_SHEET_LABELS = {
  action: "In phiếu lấy hàng",
  title: "Phiếu lấy hàng",
  description:
    "Thùng của nhiệm vụ theo thứ tự đi, gom theo ô kệ: mỗi ô và mỗi thùng có mã dạng QR và Code 128, kèm ô ký tên ở cuối.",
  generate: "Tạo file in",
  regenerate: "Tạo lại",
  printNow: "In",
  download: "Tải xuống",
  close: "Đóng",
  preview: "Xem trước phiếu lấy hàng",
  fallbackFile: "phieu-lay-hang.pdf",
  errors: {
    PICK_SHEET_EMPTY: "Nhiệm vụ không còn thùng nào để in phiếu.",
    forbidden: "Chỉ người được gán hoặc quản lý kho của nhiệm vụ mới in được phiếu này.",
    generic: "Không tạo được phiếu lấy hàng — thử lại.",
  },
  /** Tiến độ ở đầu trang. */
  progress: (picked: number, total: number) =>
    `Đã lấy ${picked.toLocaleString("vi-VN")}/${total.toLocaleString("vi-VN")} thùng`,
  profileTitle: "Thông tin nhiệm vụ",
} as const;

export const PICK_LINE_LABELS = {
  sectionTitle: "Danh sách lấy hàng",
  sectionDescription:
    "Tích thùng hoặc nhập số thùng cho lượt này — không chọn thì lấy tất cả. Mỗi dòng là một thùng (LPN).",
  // Không chọn thùng / không nhập số → lượt đi hết các thùng còn chờ lấy
  startPick: (count: number) => (count > 0 ? `Bắt đầu lấy ${count} thùng` : "Bắt đầu lấy tất cả"),
  cartonsInput: "Lấy gần nhất",
  cartonsUnit: "thùng",
  cartonSummary: "Tiến độ theo SKU",
  filter: {
    search: (column: string) => `Tìm theo ${column.toLocaleLowerCase("vi")}…`,
    noOption: "Không có lựa chọn phù hợp.",
  },
  cartonsOfSku: (picked: number, total: number) => `${picked}/${total} thùng`,
  cartonsPlaceholder: "Tất cả",
  selectedCount: (count: number) => `Đã chọn ${count} thùng`,
  actionsColumn: "Thao tác",
  progress: (picked: number, total: number) => `Đã lấy ${picked}/${total} dòng`,
  // Số thứ tự của dòng (cột "#"), không kèm mẫu số: dòng thiếu đã phân bổ lại vẫn giữ số, tiến độ bỏ dòng đó
  confirmTitle: (sequenceNo: number) => `Xác nhận dòng #${sequenceNo}`,
  /** Người lấy hàng cần biết: đi đâu, lấy thùng nào (PICK-LPN-0303: chỉ quét LPN của thùng, không quét vị trí). */
  target: (location: string, lpn: string | null | undefined, sku: string, quantity: number) =>
    lpn
      ? `Đến ${location}, lấy thùng ${lpn} — ${quantity} × ${sku}`
      : `Đến ${location}, lấy ${quantity} × ${sku}`,
  targetLocation: "Vị trí cần đến",
  targetLpn: "Thùng cần lấy (LPN)",
  /** Dòng cũ từ trước khi có thùng: BE không xác nhận được (PICK_LINE_NOT_OPEN) — báo quản lý kho phân bổ lại. */
  noLpn: "Dòng này chưa có mã thùng (LPN) — báo quản lý kho phân bổ lại.",
  lot: (lot: string) => `Lô ${lot}`,
  location: "Vị trí",
  lpn: "Mã thùng (LPN)",
  // Xác nhận lấy hàng chỉ cần quét LPN của thùng (PICK-LPN-0303): ô quét lớn, máy quét hoặc gõ tay + Enter.
  // Ô quét vị trí còn lại chỉ ở luồng báo thiếu.
  scanLocationPlaceholder: "Quét hoặc nhập mã vị trí",
  scanLocationConfirm: "Xác nhận vị trí",
  locationOk: (code: string) => `Đúng vị trí ${code}`,
  scanLpn: "Quét mã thùng (LPN)",
  scanLpnPlaceholder: "Quét hoặc nhập mã LPN",
  scanLpnConfirm: "Xác nhận dòng",
  shortScanLocation: "Quét mã vị trí để báo thiếu",
  shortScanHint: (expected: string) => `Quét mã vị trí ${expected} để báo thiếu thùng ở đó.`,
  codeSearch: "Gõ để tìm mã...",
  noCodeMatch: "Không có mã phù hợp.",
  lpnPlaceholder: "Quét hoặc nhập mã LPN của thùng",
  lpnHint:
    "Chỉ cần quét mã LPN trên thùng — thùng nào của nhiệm vụ cũng được, không cần quét vị trí.",
  binShort: {
    title: (location: string) => `Báo thiếu thùng ở ${location}`,
    shelfTitle: (shelf: string) => `Báo thiếu thùng ở kệ ${shelf}`,
    shelfAction: (shelf: string) => `Báo thiếu ở kệ ${shelf}`,
    shelfScanHint: (shelf: string) => `Quét tem một bin bất kỳ của kệ ${shelf}.`,
    shelfScanWrong: (shelf: string) =>
      `Mã này không phải bin của kệ ${shelf} — quét tem trên kệ ${shelf}.`,
    hint: "Tick các thùng không lấy được rồi bấm lý do. Đơn tạm giữ tới khi quản lý kho phân bổ lại.",
    selectAll: "Bin trống — chọn tất cả",
    back: "Quay lại quét",
    done: (count: number) => `Đã báo thiếu ${count} thùng`,
  },
  walkScan: {
    label: "Quét mã LPN thùng đã lấy",
    placeholder: "Quét mã LPN trên thùng",
    hint: "Lấy thùng nào trước cũng được — quét LPN là xác nhận thùng đó ngay, không cần quét vị trí.",
    submit: "Xác nhận thùng",
    dialogTitle: (location: string) => `Lấy thùng ở ${location}`,
  },
  binProgress: (done: number, total: number, location: string) =>
    `Đã lấy ${done}/${total} thùng ở ${location}`,
  submit: "Xác nhận dòng",
  select: "Chọn",
  selectLine: (sequenceNo: number) => `Chọn dòng ${sequenceNo}`,
  done: (sequenceNo: number) => `Đã lấy dòng #${sequenceNo}`,
  allPicked: "Đã lấy đủ mọi dòng — bấm Hoàn tất lấy hàng.",
  notPlanned: "Danh sách dòng sẽ được tạo khi bắt đầu lấy hàng.",
  noLines: "Nhiệm vụ chưa có dòng lấy hàng nào.",
  // Task bắt đầu lấy hàng trước khi BE có dòng lấy hàng (SCRUM-267): BE lập dòng khi gọi lại picking-start
  linesNotPlanned:
    "Nhiệm vụ chưa có danh sách dòng lấy hàng (bắt đầu trước khi có lấy hàng theo dòng).",
  planLines: "Tạo danh sách dòng",
  planLinesFirst: "Tạo danh sách dòng lấy hàng trước khi hoàn tất.",
  onlyAssignee: "Chỉ người được gán mới xác nhận dòng lấy hàng.",
  awaitingPutBack: (count: number) => `Còn ${count} dòng đã lấy chờ trả về kệ.`,
  loadError: "Không tải được danh sách dòng lấy hàng.",
  linesUnavailable: "Chưa tải được dòng lấy hàng — bấm Thử lại ở danh sách dòng để hoàn tất.",
  // Báo thiếu thùng (BE `POST …/pick-lines/{lineId}/short`, docs 07 §4.4 bước 9) và phân bổ lại (`…/reallocation`)
  shortAction: "Báo thiếu thùng",
  shortTitle: "Báo thiếu thùng",
  shortReason: "Lý do",
  shortReasonPlaceholder: "Chọn lý do",
  shortReasons: {
    NOT_FOUND: "Không thấy thùng ở vị trí",
    DAMAGED: "Thùng hư hỏng, không giao được",
  },
  shortHint: "Cả thùng được báo thiếu; đơn sẽ tạm giữ cho tới khi quản lý kho phân bổ lại.",
  shortColumn: "SL thiếu",
  onHoldForShort: (count: number) =>
    `Đơn đang tạm giữ vì ${count} dòng thiếu thùng — chờ quản lý kho phân bổ lại.`,
  reallocate: "Phân bổ lại",
  reallocateLine: (sequenceNo: number) => `Phân bổ lại dòng ${sequenceNo}`,
  reallocateConfirm: (sku: string, lpn: string | null | undefined) =>
    `Phân bổ lại ${sku}${lpn ? ` (thùng ${lpn})` : ""} sang thùng khác còn hàng ở kho?`,
  // Bù thùng hư hỏng đã bị loại ở trạm kiểm thùng (BE `reallocation` nhận dòng này, docs 08 §4.2 bước 4 → 07 §4.4 bước 10)
  removedDamaged: "Thùng hư hỏng, đã loại ở trạm kiểm thùng",
  replaceRemoved: "Bù thùng",
  replaceRemovedLine: (sequenceNo: number) => `Bù thùng cho dòng ${sequenceNo}`,
  replaceRemovedConfirm: (sku: string, lpn: string | null | undefined) =>
    `Bù thay thùng ${sku}${lpn ? ` (thùng ${lpn})` : ""} đã loại ở trạm kiểm thùng bằng thùng khác còn hàng ở kho?`,
  openLeft: (count: number) => `Còn ${count} dòng chưa lấy`,
  shortLeft: (count: number) => `Còn ${count} dòng thiếu thùng chờ phân bổ lại`,
  /** Dòng STAGED: thùng đã nằm ở khu chờ xuất của task, chưa trừ tồn (docs 07 §4.2 bước 5). */
  stagedAt: (locationCode: string) => `Tại khu chờ xuất ${locationCode}`,
  column: {
    location: "Vị trí",
    lpn: "LPN",
    sku: "SKU",
    lot: "Lô",
    /** Cột gộp SKU + dòng phụ "Lô …" (ô hai dòng) — bảng hẹp ở 1280 px vẫn vừa khung. */
    skuLot: "SKU / Lô",
    allocated: "SL/thùng",
    picked: "SL đã lấy",
    status: "Trạng thái",
  },
  /** Xác nhận lấy ngay trên bảng (không quét) — từng dòng hoặc lấy hết các dòng còn chờ. */
  confirmRow: {
    action: "Xác nhận lấy",
    all: (count: number) => `Xác nhận lấy hết (${count} thùng)`,
    allTitle: "Xác nhận lấy hết?",
    allDescription: (count: number) =>
      `Xác nhận đã lấy ${count} thùng còn chờ trong bảng — mỗi thùng được xác nhận lần lượt như khi quét LPN.`,
    running: (done: number, total: number) => `Đang xác nhận ${done}/${total}…`,
    allDone: (count: number) => `Đã xác nhận lấy ${count} thùng`,
    partial: (done: number, failed: number) =>
      `Đã xác nhận ${done} thùng, ${failed} thùng chưa xác nhận được — xem lại các dòng còn chờ.`,
  },
  /** Bảng thùng đã lấy dưới lộ trình khi đang đi lượt. */
  taken: {
    title: "Thùng đã lấy",
    count: (count: number) => `${count} thùng`,
    pickedAt: "Lấy lúc",
    empty: "Chưa lấy thùng nào — quét LPN thùng vừa lấy ở ô bên phải.",
  },
  /** Lộ trình lấy hàng trên bản đồ kho (docs 07 §1, BR-03.3, C17) — BE `GET /tasks/{id}/route`. */
  route: {
    title: "Lộ trình",
    // Chỉ là gợi ý (docs 07 BR-03.3): quét dòng theo thứ tự nào cũng được
    note: "Gần nhất trước, tính lại sau mỗi lần quét. Chỉ là gợi ý — lấy theo thứ tự nào cũng được.",
    stop: (sequence: number) => `Điểm dừng ${sequence}`,
    cartons: (count: number) => `${count} thùng`,
    next: "Đi tới tiếp theo",
    noMap: "Chưa có trên bản đồ",
    // Rỗng cả khi còn dòng thiếu chờ phân bổ lại — không nói "đã lấy hết"
    empty: "Không còn điểm dừng.",
    walkDone: "Lượt này đã lấy xong.",
    nextWalk: "Chọn lượt tiếp",
    chooseAgain: "Chọn lại thùng",
    loadError: "Không tải được lộ trình.",
  },
} as const;

/** Lỗi xác nhận / báo thiếu / phân bổ lại dòng lấy hàng (BE ErrorCode, 409 trừ khi ghi khác). */
export const PICK_LINE_ERROR_MESSAGES = {
  // Quét LPN không xác nhận được dòng nào (PICK-LPN-0303)
  // Quét lại thùng đã lấy vẫn là quét thành công (không lỗi) — chỉ báo nhẹ
  alreadyPicked: (lpn: string) => `Đã lấy thùng ${lpn}`,
  notInTask: "Mã không thuộc nhiệm vụ này",
  locationMismatch: (expected: string) => `Sai vị trí lấy hàng — dòng này lấy ở ${expected}`,
  itemMismatch: (lpn: string | null | undefined) =>
    lpn ? `Sai thùng — dòng này lấy thùng ${lpn}` : "Sai thùng — chỉ quét đúng mã LPN của dòng này",
  lineNotOpen: "Dòng này đã được lấy, báo thiếu hoặc huỷ ở nơi khác. Danh sách đã được tải lại.",
  taskState:
    "Nhiệm vụ không còn ở bước lấy hàng (đơn đã huỷ hoặc nhiệm vụ đã hoàn tất). Dữ liệu đã được tải lại.",
  notAssignee: "Nhiệm vụ không còn được gán cho bạn. Dữ liệu đã được tải lại.",
  // 404 ở thao tác không xét người được gán (phân bổ lại — BE reallocateShort): task / đơn / dòng không còn
  lineMissing: "Nhiệm vụ hoặc dòng lấy hàng không còn tồn tại. Dữ liệu đã được tải lại.",
  reservationNotActive: "Phần giữ hàng của dòng này không còn hiệu lực — báo quản lý kho.",
  productionHold: "Hàng của dòng này đang giữ cho sản xuất, không lấy được.",
  policyConflict: "Tồn hiện tại cần đối soát trước khi lấy — báo quản lý kho.",
  // BE PICK_HOLD_NOT_IN_CARTON: khoản giữ cũ không nằm trong thùng nào → phân bổ lại thành thùng nguyên
  holdNotInCarton: "Hàng giữ của dòng này không nằm trong thùng nào — báo quản lý kho phân bổ lại.",
  inProgress: "Lần gửi trước đang được xử lý, đợi giây lát rồi thử lại.",
  network: "Không gửi được — kiểm tra mạng rồi bấm Xác nhận lại.",
  // BE INSUFFICIENT_STOCK (409) khi phân bổ lại: không có thùng khác đủ hàng, không đổi gì
  insufficientStock: "Không đủ thùng khác ở kho để phân bổ lại",
} as const;

/** Màn "Trả hàng về kệ" (BE `GET /fulfillment/put-backs`, SCRUM-275). */
export const PUT_BACK_LABELS = {
  title: "Trả hàng về kệ",
  searchPlaceholder: "Tìm số đơn, SKU hoặc vị trí lấy",
  // Badge thanh "Cấu hình" — tách "Tìm kiếm chính" khỏi bộ lọc (data-table-mode-a §3)
  searchSummary: "Tìm kiếm chính",
  // Lọc chữ trên header cột (backoffice-erp-ui A5) — lọc trên trang đã tải như ô tìm
  summaryColumnSearch: "Tìm trong cột",
  columnSearch: (label: string) => `Tìm theo ${label.toLocaleLowerCase("vi")}…`,
  action: "Trả về kệ",
  actionFor: (sku: string, orderNumber: string) => `Trả ${sku} của đơn ${orderNumber} về kệ`,
  location: "Vị trí trả",
  locationPlaceholder: "Chọn ô kệ đang hoạt động",
  /** Thùng bị loại ở trạm kiểm vì hư hỏng (`quarantine`): vào khu cách ly của kho, không về bin (docs 08 §4.2 bước 4). */
  quarantineLocation: "Khu cách ly",
  quarantineLocationPlaceholder: "Chọn khu cách ly đang hoạt động",
  quarantineBadge: "Cách ly",
  /** Không bin nào của kho vừa thùng → cất vào khu tạm (docs 07 BR-12, 05 BR-13). */
  overflowHint: "Không ô kệ nào của kho vừa thùng này — chọn khu tạm (OVERFLOW) để cất lại.",
  overflowOption: "Khu tạm",
  quarantineHint: "Thùng hư hỏng được loại ở trạm kiểm — cất nguyên thùng vào khu cách ly của kho.",
  lpn: "Mã thùng (LPN)",
  lpnPlaceholder: "Quét hoặc nhập mã LPN của thùng",
  lpnHint: "Quét đúng LPN của thùng này để xác nhận trả.",
  summary: (
    qty: number,
    sku: string,
    lot: string | null | undefined,
    orderNumber: string,
    lpn?: string | null,
  ) =>
    `Trả ${lpn ? `thùng ${lpn} — ` : ""}${qty} × ${sku}${lot ? ` (lô ${lot})` : ""} của đơn ${orderNumber} về kệ.`,
  empty: "Không có hàng chờ trả về kệ",
  emptyDescription: "Hàng đã lấy của các đơn bị huỷ sẽ xuất hiện ở đây.",
  emptyInWarehouse: "Kho này không có hàng chờ trả",
  noMatch: "Không tìm thấy dòng khớp",
  noMatchDescription: "Thử từ khoá khác hoặc bỏ bộ lọc.",
  truncated: (shown: number, total: number) =>
    `Đang hiện ${shown}/${total} dòng cũ nhất — trả bớt rồi tải lại để thấy phần còn lại.`,
  // Không tải được sơ đồ kho (thiếu warehouse-locations:READ / mạng) → vẫn trả về bin đã lấy ra; BE tự kiểm bin
  locationsFallback: "Không tải được sơ đồ kho — chỉ chọn được ô kệ đã lấy ra.",
  openQueue: "Mở hàng đợi trả về kệ",
  // Dòng Put Back trong bảng dòng lấy hàng: BE `putBackQty` / `putBackLocationCode` (có thể khác bin lấy ra)
  returnedTo: (qty: number, locationCode: string) => `Đã trả ${qty} về ${locationCode}`,
  column: {
    order: "Đơn hàng",
    lpn: "LPN",
    sku: "SKU",
    lot: "Lô",
    /** Cột gộp SKU + dòng phụ "Lô …" (ô hai dòng) — bảng vừa khung ở 1280 px, không phải cuộn ngang. */
    skuLot: "SKU / Lô",
    pickedQty: "SL đã lấy",
    fromLocation: "Vị trí lấy",
    pickedAt: "Lấy lúc",
    /** Cột gộp vị trí lấy + dòng phụ giờ lấy (ô hai dòng). */
    fromLocationAt: "Vị trí / lúc lấy",
    actions: "Thao tác",
  },
} as const;

/** Lỗi `POST …/pick-lines/{lineId}/put-back` và `GET /fulfillment/put-backs`. */
export const PUT_BACK_ERROR_MESSAGES = {
  locationInvalid: "Vị trí trả phải là ô kệ đang hoạt động của kho này",
  quarantineLocationInvalid: "Thùng hư hỏng phải vào khu cách ly đang hoạt động của kho này",
  // BE PICK_ITEM_MISMATCH khi cất lại: chỉ đúng LPN của dòng mới xác nhận được
  itemMismatch: (lpn: string | null | undefined) =>
    lpn ? `Sai thùng — dòng này trả thùng ${lpn}` : "Sai thùng — quét đúng mã LPN của dòng này",
  // BE CARTON_DOES_NOT_FIT_BIN (422, BR-12): thùng phải vừa bin theo từng chiều
  doesNotFit: "Thùng không vừa ô kệ này theo kích thước — chọn ô kệ khác",
  // BE PUT_BACK_OVERFLOW_NOT_ALLOWED (409, BR-12): còn bin nhận được thùng thì chưa được cất vào khu tạm
  overflowNotAllowed: "Vẫn còn ô kệ nhận được thùng này — cất lại vào ô kệ, không vào khu tạm",
  // BE STOCK_PACKAGE_TAKEN_WHOLE: một phần thùng đã đi cách ly lúc kiểm, không cất cả thùng về bin được
  takenWhole:
    "Một phần thùng đã được lấy ra lúc kiểm nên không cất nguyên thùng về ô kệ được — báo quản lý kho.",
  notRequired: "Dòng này đã được trả về kệ hoặc không cần trả. Danh sách đã được tải lại.",
  notFound: "Không tìm thấy dòng này nữa. Danh sách đã được tải lại.",
  // D58 vòng 3: BE PUT_BACK_GOODS_LEFT (409) — thùng đã rời kho trong một lô hàng (bàn giao / giao / hoàn về)
  goodsLeft: "Thùng này đã rời kho theo một lô hàng - không cất lại. Dữ liệu đã được tải lại.",
  outOfScope: "Kho này nằm ngoài phạm vi kho bạn phụ trách.",
  network: "Không gửi được — kiểm tra mạng rồi thử lại.",
} as const;

/** Task lấy hàng của ca giao lại hàng hoàn (D58 §2.G, BE `FulfillmentTaskResponse.redeliveryCaseId` / `travelsWithBatchSeq`). */
export const REDELIVERY_TASK_LABELS = {
  badge: "Giao lại hàng hoàn",
  travelsWith: (seq: number) => `Đi cùng đợt ${seq}, lên xe chở đợt đó`,
  field: "Giao lại",
  openCase: "Xem ca hàng hoàn",
} as const;
