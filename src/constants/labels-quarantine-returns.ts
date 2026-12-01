/**
 * WF-05 (docs 20 §4.4 bước 3, 17 §4.15 bước 63, 05 §4.4): màn Cách ly — danh sách đơn có hàng hoàn đã xác nhận và đang
 * nằm ở khu QUARANTINE, theo phiếu nhập hàng hoàn; chọn một phiếu để đối chiếu từng LPN rồi gỡ cách ly / ghi giảm.
 */

/** BE `ReturnedCartonOrigins.CartonState` — việc có thể làm với thùng lúc này. */
export const QUARANTINE_RETURN_CARTON_STATES = [
  "AWAITING_DECISION",
  "PUTAWAY_PENDING",
  "WRITE_OFF_PENDING",
  "REFUND_DECISION_PENDING",
] as const;

/** Trạng thái thùng → chuỗi status sẵn có của `StatusDot` (chỉ để lấy tone); nhãn Việt ở `stateLabels`. */
export const QUARANTINE_RETURN_STATE_TONE = {
  AWAITING_DECISION: "On Hold",
  PUTAWAY_PENDING: "In Progress",
  WRITE_OFF_PENDING: "Pending Approval",
  REFUND_DECISION_PENDING: "Pending Approval",
} as const;

export const QUARANTINE_RETURN_LABELS = {
  title: "Đơn có hàng hoàn đang cách ly",
  hint: "Phiếu nhập hàng hoàn đã xác nhận còn thùng ở khu QUARANTINE. Chọn một phiếu để xem LPN dự kiến và quét đối chiếu.",
  caption: "Phiếu nhập hàng hoàn còn thùng đang cách ly",
  empty: "Không có hàng hoàn nào đang chờ xử lý",
  emptyDescription:
    "Chỉ hiện phiếu nhập hàng hoàn đã xác nhận còn thùng đang ở khu cách ly. Vẫn có thể quét LPN hoặc xem theo khu bên dưới.",
  loadError: "Không tải được danh sách hàng hoàn đang cách ly",
  open: "Xem LPN",
  /** Phiếu chưa có số (BE không trả) — không hiện id kỹ thuật thay vào (backoffice-erp-ui 17b). */
  unnamedReceipt: "đang chọn",
  columns: {
    order: "Đơn hàng",
    shipment: "Shipment / yêu cầu trả",
    receipt: "Phiếu hoàn",
    failureCase: "Ca giao thất bại",
    receivedAt: "Ngày nhận",
    cartons: "Thùng chờ xử lý",
    action: "Thao tác",
  },
  cartonsCount: (waiting: number, total: number) => `${waiting} / ${total}`,
  selected: {
    back: "Về danh sách đơn có hàng hoàn",
    order: "Đơn hàng",
    shipment: "Shipment hoàn về",
    returnRequest: "Yêu cầu trả hàng",
    receipt: "Phiếu nhập hàng hoàn",
    failureCase: "Ca giao thất bại",
    receivedAt: "Ngày nhận",
    caption: "LPN dự kiến của phiếu hoàn",
    scanLabel: "Quét LPN để đối chiếu với phiếu hoàn này",
    scanPlaceholder: "Quét hoặc gõ LPN",
    gone: "Phiếu hoàn này không còn thùng nào đang cách ly.",
  },
  cartonColumns: {
    lpn: "LPN",
    sku: "SKU",
    lot: "Lô",
    quantity: "SL",
    location: "Vị trí",
    state: "Trạng thái xử lý",
    action: "Thao tác",
  },
  stateLabels: {
    AWAITING_DECISION: "Chờ quyết định",
    PUTAWAY_PENDING: "Đã gỡ cách ly — chờ cất",
    WRITE_OFF_PENDING: "Ghi giảm chờ duyệt",
    REFUND_DECISION_PENDING: "Chờ quyết hoàn tiền",
  },
  handle: "Xử lý thùng",
  openPutaway: "Xem nhiệm vụ cất",
  scan: {
    matched: (lpn: string) => `${lpn} thuộc phiếu hoàn này.`,
    notInReturn: (lpn: string, receipt: string) =>
      `${lpn} không thuộc phiếu hoàn ${receipt} — không xử lý thùng này ở đây.`,
    notActionable: (lpn: string, state: string) =>
      `${lpn} thuộc phiếu hoàn này nhưng đang "${state}".`,
  },
} as const;
