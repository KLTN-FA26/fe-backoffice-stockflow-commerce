/**
 * Nhãn của chuyến xe (mỗi xe của kế hoạch xếp xe là một chuyến — docs 09 §4.2 bước 6–9, BR-14, BR-15): xe của kế hoạch,
 * dỡ kiện / huỷ có kiểm soát (chuyến cũ), biên bản theo xe. Phân xe & tài xế: `labels-shipping-assignment.ts`.
 */

export const SHIPPING_FTL_LABELS = {
  planColumn: "Kế hoạch / xe",
  planCode: "Kế hoạch",
  vehicleSeq: "Xe số",
  vehicleType: "Loại xe",
  planCard: "Xe của kế hoạch xếp xe",
  /* ── Xe bị huỷ khi đã đặt ───────────────────────────────────────── */
  bookingToCancel: {
    title: "Nhớ huỷ xe đã đặt với bên vận chuyển",
    body: "Chuyến này đã huỷ nhưng xe vẫn còn đặt ở ngoài hệ thống — hãy tự liên hệ bên vận chuyển để huỷ xe (hệ thống không huỷ giúp).",
    autoCancelled: "Hệ thống tự huỷ chuyến này vì xe không còn gì để chở (các đơn trên xe đã huỷ).",
    reason: "Lý do huỷ:",
  },
  /* ── Xe của kế hoạch (chỉ đọc, NC-1b) ───────────────────────────── */
  vehicleSpec: {
    type: "Loại xe",
    box: "Lòng xe (dài × rộng × cao)",
    payload: "Tải trọng",
    mm: "mm",
    kg: "kg",
  },
  /* ── Dỡ kiện của đơn đã huỷ ─────────────────────────────────────── */
  unload: {
    title: "Thùng cần dỡ khỏi xe",
    description:
      "Đơn của các thùng này đã huỷ khi xe đang xếp. Quét từng thùng để dỡ xuống; còn thùng chưa dỡ thì chưa bàn giao được.",
    label: "Quét mã thùng để dỡ xuống",
    placeholder: "Quét hoặc nhập mã thùng cần dỡ rồi nhấn Enter",
    hint: "Hàng dỡ xuống quay về kho qua hàng đợi cất hàng của lấy hàng.",
    parcel: "Mã thùng",
    shipment: "Lô giao",
    reason: "Lý do",
    requestedAt: "Yêu cầu lúc",
    accepted: "Đã dỡ xuống",
    readOnly: "Bạn chỉ có quyền xem — dỡ thùng cần quyền xếp xe & bàn giao.",
    notPending: "Thùng này không nằm trong danh sách cần dỡ của xe này.",
    /** Xe đã huỷ có kiểm soát: kiện bị khoá tới khi quét dỡ xuống (SCRUM-474 UNLOAD-DESIGN điểm 4-5). */
    controlledTitle: "Thùng còn trên xe đã huỷ — quét dỡ xuống",
    controlledDescription:
      "Xe này đã huỷ có kiểm soát. Thùng bị khoá — không xếp lên xe khác, không đưa vào kế hoạch mới — cho tới khi từng thùng được quét dỡ xuống. Quét mã trên nhãn từng thùng.",
    reasonCode: "Mã lý do",
    action: "Thao tác",
    overrideButton: "Xác nhận không quét",
    overrideTitle: "Xác nhận dỡ thùng không cần quét",
    overrideDescription:
      "Chỉ dùng khi nhãn thùng bị hỏng, không quét được. Thùng được coi là đã dỡ xuống; hệ thống ghi lại người xác nhận, thời điểm và ghi chú.",
    overrideNote: "Ghi chú (tình trạng nhãn)",
    overrideConfirm: "Xác nhận đã dỡ",
    overrideDone: "Đã xác nhận dỡ thùng không quét",
    overrideAria: (labelCode: string) => `Xác nhận dỡ thùng ${labelCode} không cần quét`,
    needsManager: "Nhãn hỏng không quét được? Quản lý kho xác nhận dỡ thùng không cần quét.",
  },
  /* ── Huỷ có kiểm soát sau khi đã xếp hàng (SCRUM-474 UNLOAD-DESIGN, docs 09 BR-14) ─────────── */
  controlledCancel: {
    /** Nhãn của bốn mã lý do (BE `UnloadReasonCode`). */
    reasonCode: {
      XE_HONG: "Xe hỏng",
      SAI_XE: "Sai xe",
      KIEN_KHONG_VUA: "Thùng không vừa",
      KHAC: "Khác",
    },
    reasonCodeLabel: "Lý do",
    reasonCodePlaceholder: "Chọn lý do huỷ",
    noteLabel: "Ghi chú",
    noteHint: "Ghi rõ chuyện gì đã xảy ra.",
    cancelButton: "Huỷ có kiểm soát",
    vehicle: {
      title: "Huỷ có kiểm soát xe",
      description:
        "Xe hỏng hoặc sai xe: chuyến này bị huỷ ngay, các thùng đã quét lên xe bị khoá cho tới khi từng thùng được quét dỡ xuống. Một chuyến mới (Chưa đặt xe) với cùng sơ đồ xếp được tạo thay thế để đặt xe khác — hoặc sơ đồ tính lại nếu gỡ lô giao khỏi xe; các xe còn lại của kế hoạch vẫn đi tiếp.",
      confirm: "Huỷ xe này",
      cardTitle: "Xe gặp sự cố?",
      cardHint:
        "Huỷ có kiểm soát xe đang xếp hàng: xe dỡ hết thùng xuống rồi quay về Chưa đặt xe với cùng sơ đồ xếp, để đặt xe khác. Chỉ quản lý kho làm được.",
    },
    plan: {
      title: "Huỷ có kiểm soát kế hoạch",
      description:
        "Kế hoạch và các xe bị huỷ ngay, không mở lại được. Thùng đã lên xe bị khoá tới khi quét dỡ xuống.",
      confirm: "Huỷ kế hoạch",
      disabledVehicleLeft:
        "Đã có xe rời kho nên không huỷ cả kế hoạch được — huỷ có kiểm soát từng xe còn lại ở màn chuyến của xe đó.",
      pendingTitle: "Thùng còn phải dỡ khỏi xe",
      pendingDescription:
        "Các thùng này còn nằm trên xe (đơn đã huỷ hoặc xe đã huỷ có kiểm soát) và bị khoá cho tới khi được quét dỡ xuống. Mở chuyến của xe để quét từng thùng (hoặc để quản lý kho xác nhận khi nhãn hỏng).",
      pendingLoad: "Chuyến",
      pendingVehicle: "Xe số",
      pendingOpen: "Mở chuyến để dỡ",
      cancelledReason: "Lý do huỷ có kiểm soát",
    },
    /** Bỏ xe chưa xếp khỏi kế hoạch khi mọi xe còn lại đã đi (SCRUM-474 UNLOAD-DROP). */
    drop: {
      button: "Bỏ xe khỏi kế hoạch",
      title: "Bỏ khỏi kế hoạch xe số",
      description:
        "Chuyến của xe này bị huỷ, thùng trên xe chờ kế hoạch mới. Các xe khác đã đi nên kế hoạch hoàn tất.",
      confirm: "Bỏ xe khỏi kế hoạch",
    },
    cancelledBanner: {
      title: "Xe đã huỷ có kiểm soát",
      replacement: "Chuyến thay thế (Chưa đặt xe, cùng sơ đồ xếp):",
      reason: "Lý do:",
    },
  },
  /* ── Biên bản theo xe ───────────────────────────────────────────── */
  manifest: {
    vehicle: "Xe của kế hoạch",
    vehicleValue: (planCode: string | null | undefined, seq: number | null | undefined) =>
      [planCode, seq != null ? `xe số ${seq}` : null].filter(Boolean).join(" · ") || "—",
    vehicleType: "Loại xe",
    perVehicleNote: "Biên bản của riêng xe này — chỉ gồm thùng kế hoạch xếp lên xe.",
    tripCode: "Mã chuyến",
    tripQr: "Mã QR của mã chuyến",
    tripBarcode: "Mã vạch của mã chuyến",
  },
  handover: {
    doneTitle: "Xe đã bàn giao",
    // Chốt 11/12/2026: mỗi xe một lô (lô trên nhiều xe được tách khi chốt kế hoạch). "Chờ xe cuối" chỉ còn ở kế hoạch cũ.
    shipmentStatus: { HANDED_OVER: "Đã bàn giao", READY_TO_DISPATCH: "Chờ xe cuối (kế hoạch cũ)" },
    description:
      "Hai bên đã ký biên bản giấy của riêng xe này; các lô trên xe chuyển Đã bàn giao. Kế hoạch xếp xe chuyển Đã xuất khi mọi xe đã đi.",
    doneSummary: (packages: number, vehicle: string) =>
      `Đã bàn giao ${packages} thùng lên ${vehicle}.`,
    doneVehicleFallback: "xe",
    doneLots: "Các lô trên xe này:",
  },
  disabledReason: {
    unloadPending: "Còn thùng của đơn đã huỷ trên xe — dỡ xuống trước khi bàn giao.",
  },
  noActions: {
    planned: "Chưa phân xe & tài xế.",
    assigned: "Đã phân xe — in bộ chứng từ bàn giao rồi xác nhận bàn giao.",
  },
} as const;

export const SHIPPING_FTL_TOAST_MESSAGES = {
  unloaded: "Đã dỡ thùng khỏi xe",
  controlledCancelled: "Đã huỷ xe có kiểm soát — chuyến thay thế đã sẵn sàng để đặt xe",
  controlledCancelledNoReplacement:
    "Đã huỷ xe có kiểm soát — xe không còn gì để chở nên không có chuyến thay thế",
  planControlledCancelled: "Đã huỷ có kiểm soát kế hoạch",
  unloadOverridden: "Đã xác nhận dỡ thùng không quét",
} as const;

/** Lỗi quét kiện sai xe (BE 409 PACKAGE_NOT_IN_LOAD kèm `vehicleSeq`, `loadCode`) — `{seq}` / `{code}` được thay. */
export const SHIPPING_WRONG_VEHICLE_NO_CODE_MESSAGE =
  "Thùng này thuộc xe số {seq} — không xếp lên xe này.";

export const SHIPPING_WRONG_VEHICLE_MESSAGE =
  "Thùng này thuộc xe số {seq} ({code}) — không xếp lên xe này.";
