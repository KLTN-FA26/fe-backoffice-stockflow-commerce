/**
 * Nhãn của trình soạn xếp tay kế hoạch xếp xe (SCRUM-287 PR F5) — port từ `messages/vi/nesting.json` (`manualEdit.*`) của
 * `nesting-standalone`, bỏ phần thêm SKU / chạy thử / giải lại bằng solver (design v2 §4). `UI_LABELS.loadPlan.editor` trỏ về đây.
 */

/**
 * Lý do một thao tác soạn bị từ chối và được báo cho người dùng (không có bước hoàn tác). Các lý do "nudgeBlocked" /
 * "unchanged" / "nothingToSettle" cố ý không có thông báo: thao tác không làm gì thì im lặng.
 */
export const LOAD_PLAN_EDITOR_REJECT_MESSAGES = {
  notFound: "Không tìm thấy thùng hoặc xe này nữa.",
  placeInvalid:
    "Vị trí này không hợp lệ (ra ngoài lòng xe, chồng thùng khác, thiếu đỡ hoặc không lọt cửa xe).",
  overweight: "Đặt thùng này sẽ vượt tải trọng của xe.",
  rotateForbidden: "Thùng này không được xoay.",
  rotateNoFit: "Hướng này không vừa chỗ hiện tại của thùng.",
} as const;

/** Mã lỗi BE khi danh sách kiện / xe gửi lên không khớp kế hoạch (`VALIDATION_FAILED` + mã trường). */
export const LOAD_PLAN_EDITOR_STALE_MESSAGES = {
  LOAD_PLAN_PACKAGE_MISSING: "Kế hoạch có thùng mới mà bản bạn đang sửa chưa có.",
  LOAD_PLAN_PACKAGE_UNKNOWN: "Bản bạn đang sửa có thùng không còn thuộc kế hoạch.",
  LOAD_PLAN_PACKAGE_DUPLICATE: "Một thùng xuất hiện hai lần trong bản bạn đang sửa.",
  LOAD_PLAN_VEHICLE_MISSING: "Kế hoạch có xe mà bản bạn đang sửa chưa có.",
  LOAD_PLAN_VEHICLE_UNKNOWN: "Bản bạn đang sửa có xe không còn thuộc kế hoạch.",
  LOAD_PLAN_VEHICLE_DUPLICATE: "Một xe xuất hiện hai lần trong bản bạn đang sửa.",
} as const;

export const LOAD_PLAN_EDITOR_LABELS = {
  open: "Chỉnh xếp tay",
  title: "Chỉnh xếp tay",
  exit: "Thoát chỉnh sửa",
  /** Bản nháp sessionStorage của lần mở trước (QA UX-15). */
  draft: {
    found: "Có bản chỉnh chưa lưu từ lần mở trước.",
    restore: "Khôi phục",
    discard: "Bỏ bản đó",
  },
  discard: {
    title: "Bỏ các thay đổi chưa lưu?",
    description: "Các chỉnh sửa trên màn này chưa được gửi lên máy chủ và sẽ mất.",
    confirm: "Bỏ thay đổi",
    keep: "Tiếp tục chỉnh sửa",
  },
  toolbar: {
    group: "Công cụ chỉnh xếp tay",
    undo: "Hoàn tác",
    redo: "Làm lại",
    multiOff: "Chọn nhiều",
    multiOn: (n: number) => `Đang chọn nhiều (${n})`,
    emptyOff: "Xem chỗ trống",
    emptyOn: "Đang xem chỗ trống",
    settle: "Hạ thùng lơ lửng",
    computing: "Đang tính chỗ trống…",
    stats: {
      boxes: "Thùng trên xe",
      tray: "Ở khay",
      weight: "Khối lượng",
      volume: "Thể tích",
    },
  },
  vehicle: {
    boxes: (n: number) => `${n} thùng`,
    /** Tab xe: "x / max kg" để thấy còn bao nhiêu tải trọng, và tab có xe vượt tải. */
    weight: (kg: string, max: string) => `${kg} / ${max} kg`,
  },
  selection: {
    title: "Thùng đang chọn",
    count: (n: number) => `${n} thùng đã chọn`,
    position: (x: number, y: number, z: number) => `(${x}, ${y}, ${z}) mm`,
    toTray: "Đưa ra khay",
    toTrayN: (n: number) => `Đưa ${n} thùng ra khay`,
    toVehicle: (seq: number) => `Chuyển sang xe #${seq}`,
    toVehicleMenu: "Chọn xe khác để chuyển sang",
    toVehicleHint:
      "Đưa ra khay chung rồi mở xe kia để bấm ô xanh đặt vào; thùng của một bộ phải đi cùng một xe.",
    /** Dòng của một xe trong danh sách "Chuyển sang xe ▾": còn bao nhiêu chỗ / vì sao không nhận được. */
    vehicleRoom: (seq: number, kgLeft: string, volumePct: string) =>
      `Xe #${seq} · còn ${kgLeft} kg · trống ${volumePct}`,
    vehicleRoomBlocked: (seq: number, why: string) => `Xe #${seq} · ${why}`,
    cannotTake: { weight: "vượt tải trọng", volume: "không đủ chỗ trống" },
    selectPeers: (n: number) => `Chọn thêm thùng cùng loại (${n})`,
    selectKit: (n: number) => `Chọn cả bộ (${n})`,
    deselect: "Bỏ chọn",
    nudge: {
      left: "Sang trái",
      right: "Sang phải",
      toDoor: "Về phía cửa",
      inward: "Vào phía đầu xe",
      up: "Nâng lên",
      down: "Hạ xuống",
      stepLabel: "Bước (mm)",
      edge: "Sát cạnh",
    },
    rotate: {
      title: "Xoay (dài×rộng×cao theo trục xe)",
      current: "Hướng hiện tại",
      noFit: "Không vừa chỗ này",
      fixed: "Thùng này không được xoay.",
      single: "Thùng này chỉ có một hướng đặt.",
      /** Tooltip của hướng bị khoá vì không lọt cửa xe. */
      blockedDoor: "Hướng gạch ngang: không lọt cửa xe.",
      mixed: "Chọn các thùng cùng loại để xoay cùng lúc.",
    },
  },
  /** Khung "Đơn hàng trên xe" ở cột phải: gom kiện theo đơn, "Dồn khít" và "Đưa hết ra khay". */
  orders: {
    title: "Đơn hàng trên xe",
    empty: "Xe trống.",
    compact: "Dồn khít",
    allToTray: "Đưa hết ra khay",
    orderToTray: "→ Khay",
    noOrder: "—",
    cartons: (n: number) => `${n} thùng`,
    line: (n: number, size: string, name: string) => `${n} × thùng ${size} cm · ${name}`,
  },
  cartons: {
    title: "Chọn thùng trong danh sách",
    toggle: "Danh sách thùng trên xe",
    empty: "Xe này chưa có thùng.",
    pick: (name: string, label: string) => `Chọn thùng ${name} · ${label}`,
    flagged: "vi phạm",
  },
  spaces: {
    title: "Chỗ trống lớn nhất",
    empty: "Không còn khoảng trống nào đáng kể.",
    item: (n: number, size: string) => `#${n} · ${size}`,
  },
  tray: {
    title: "Khay chung (thùng chưa xếp)",
    empty: "Khay trống — mọi thùng đã có chỗ trên xe.",
    hint: "Chọn một dòng ở khay, rồi bấm ô xanh trong khung 3D để đặt vào xe đang xem.",
    line: (name: string, n: number) => `${name} ×${n}`,
    pick: (name: string) => `Chọn ${name} để đặt vào xe`,
    selected: (name: string, n: number) => `Đang đặt: ${name} (còn ${n})`,
    allOrientations: "Mọi hướng",
    /** Hướng kiện vừa rời (hoặc của kiện cùng loại trên xe): gợi ý đầu tiên khi đặt lại. */
    previousOrientation: "Hướng cũ",
    spotList: {
      title: "Chọn vị trí đặt bằng bàn phím",
      aria: "Vị trí đặt được cho thùng đang chọn",
      hint: "Mũi tên lên / xuống chọn vị trí (ô xanh tương ứng sáng lên trong khung 3D), Enter hoặc Space để đặt.",
      option: (seq: number, x: number, y: number, z: number, size: string, supportPct: number) =>
        `Xe #${seq} · vị trí (${x}, ${y}, ${z}) mm · ${size} · đỡ ${supportPct}%`,
    },
    spots: (n: number) => `${n} vị trí đặt được`,
    noSpots: "Không còn chỗ nào cho thùng này trên xe đang xem.",
    overweight: "Xe đang xem đã đủ tải trọng, không nhận thêm thùng này.",
    computing: "Đang tính chỗ đặt…",
    flagged: "Có thùng vi phạm luật",
  },
  lines: {
    title: "Mặt hàng trên xe này",
    product: "Mặt hàng",
    onVehicle: "Trên xe",
    onTray: "Khay",
    moveOut: "→ Khay",
    qty: "Số lượng chuyển ra khay",
    qtyInvalid: "Nhập số từ 1 trở lên",
    /** Mặc định số kiện đang chọn trong khung 3D nếu có, không thì "n kiện đầu". */
    qtyRule: "Trống = thùng đang chọn, không có thì tất cả",
    empty: "Xe này chưa có thùng.",
  },
  issues: {
    title: "Kiểm tra trước khi lưu",
    some: (n: number) => `${n} vi phạm — máy chủ sẽ từ chối nếu còn khi lưu.`,
    server: "Máy chủ báo",
    vehicle: (seq: number) => `Xe #${seq}`,
    tray: "Khay",
    select: "Chọn thùng",
  },
  save: {
    save: "Lưu bố cục",
    saving: "Đang lưu…",
    clean: "Chưa có thay đổi.",
    dirty: "Có thay đổi chưa lưu.",
    emptiedVehicles: (seqs: string) =>
      `Xe ${seqs} không còn thùng nào — lưu sẽ bỏ xe đó khỏi kế hoạch.`,
    tooMany: "Quá nhiều thùng hoặc xe trong một lần lưu; chia nhỏ kế hoạch.",
    confirmTitle: "Còn vi phạm chưa xử lý",
    confirmDescription: (n: number) =>
      `Trình kiểm tra thấy ${n} vi phạm. Máy chủ kiểm tra lại toàn bộ và sẽ từ chối nếu đúng — vẫn gửi?`,
    confirmSend: "Vẫn gửi",
    violation: (n: number) =>
      `Máy chủ từ chối: ${n} vị trí vi phạm quy tắc xếp. Chưa có gì được lưu; các thùng vi phạm đã được tô đỏ.`,
    error: "Chưa lưu được. Bản chỉnh của bạn vẫn còn ở đây, bấm Lưu để thử lại.",
  },
  conflict: {
    title: "Người khác vừa thay đổi kế hoạch",
    description:
      "Bản chỉnh của bạn vẫn được giữ. Tải lại sẽ bỏ chỉnh sửa và lấy bản mới; hoặc xem người khác đã đổi gì rồi quyết định ghi đè.",
    loading: "Đang tải bản mới…",
    refreshFailed: "Không tải được bản mới của kế hoạch. Thử lại rồi chọn tiếp.",
    reload: "Tải lại",
    review: "Ghi đè sau khi xem",
    reviewTitle: "Xem trước khi ghi đè",
    changes: (moved: number) => `${moved} thùng đã đổi chỗ so với bản bạn mở.`,
    noChanges: "Bản mới chỉ khác phiên bản, không có thùng nào đổi chỗ.",
    added: (n: number) => `Kế hoạch có thêm ${n} thùng mà bản của bạn chưa có.`,
    removed: (n: number) => `Kế hoạch đã bỏ ${n} thùng mà bản của bạn còn.`,
    vehiclesChanged: "Danh sách xe của kế hoạch đã đổi.",
    cannotOverwrite: "Không ghi đè được vì tập xe hoặc tập thùng đã khác — hãy tải lại.",
    moved: (label: string, from: string, to: string) => `${label}: ${from} → ${to}`,
    place: (seq: number | null, spot?: string) =>
      seq === null ? "khay" : spot ? `xe #${seq} ${spot}` : `xe #${seq}`,
    /** "(x, y, z) · D×R×C mm" của một kiện ở một bên. */
    spot: (x: number, y: number, z: number, size: string) => `(${x}, ${y}, ${z}) · ${size}`,
    reviewHint: "Bản của bạn sẽ thay bản mới nếu ghi đè.",
    more: (n: number) => `…và ${n} thùng khác.`,
    overwrite: "Ghi đè bằng bản của tôi",
    back: "Quay lại chỉnh",
  },
  viewport: {
    aria: (code: string) => `Khung 3D chỉnh xếp xe ${code}`,
    hoverLabel: (name: string, label: string) => `${name} · ${label}`,
    landingAria: (n: number) => `${n} ô gợi ý chỗ đặt`,
    door: "Cửa xe",
  },
  notReady: "Dữ liệu kế hoạch đang được tải lại. Thử lại sau giây lát.",
  loadFailed: "Không tải được bố cục các xe nên chưa mở được trình soạn.",
  closedByStatus:
    "Kế hoạch đã đổi trạng thái nên không chỉnh xếp tay được nữa; trình soạn đã đóng và các chỉnh sửa chưa lưu không còn áp dụng.",
  loadingEditor: "Đang chuẩn bị trình soạn…",
} as const;
