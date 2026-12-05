/**
 * Nhãn, thông báo và lỗi của module 06 — danh mục kho, khai báo kho mới, bản đồ kho 2D/3D
 * (docs 06-warehouse-map-slotting, BE `WarehouseController` / `LayoutController` / `ShelfController`).
 * `UI_LABELS.warehouseMap` / `TOAST_MESSAGES.warehouseMap` trỏ về đây.
 */

import {
  WAREHOUSE_MAP_EDIT_LABELS,
  WAREHOUSE_MAP_EDIT_TOASTS,
  WAREHOUSE_WORKSPACE_LABELS,
} from "./labels-warehouse-map-edit";
import {
  LOCATION_LABEL_ERROR_MESSAGES,
  LOCATION_LABEL_PRINT_LABELS,
  WAREHOUSE_HOLDS_CARTONS_LABELS,
} from "./labels-warehouse-map-print";
import { WAREHOUSE_MAP_LIMITS as LIMITS } from "./numbers";

import type {
  AREA_TYPES,
  BIN_NAMING_SCHEMES,
  BIN_TYPES,
  BOUNDARY_TYPES,
  DOOR_STATUSES,
  WAREHOUSE_STATUSES,
} from "./statuses";

/** BE `WarehouseStatus` — kho ngưng thì mọi vị trí trong kho không dùng được (BR-16). */
export const WAREHOUSE_STATUS_LABELS: Record<(typeof WAREHOUSE_STATUSES)[number], string> = {
  ACTIVE: "Đang hoạt động",
  INACTIVE: "Ngưng hoạt động",
};

/** Nhãn loại khu vực (docs 06 §5 "Giá trị phân loại"). */
export const AREA_TYPE_LABELS: Record<(typeof AREA_TYPES)[number], string> = {
  RECEIVING: "Khu nhận hàng",
  QUARANTINE: "Khu cách ly",
  // docs 06 §5, BR-22: khu xuất hàng — kiểm đủ thùng, dán nhãn giao tại chỗ, chờ xe
  DISPATCH: "Khu xuất hàng",
  STAGING: "Khu chờ xuất",
  OVERFLOW: "Khu tràn",
  PRODUCTION: "Xưởng in",
  NON_STORAGE: "Không chứa hàng",
};

export const BIN_TYPE_LABELS: Record<(typeof BIN_TYPES)[number], string> = {
  STANDARD: "Tiêu chuẩn",
  PALLET: "Pallet",
  SMALL_PARTS: "Linh kiện nhỏ",
};

export const BOUNDARY_TYPE_LABELS: Record<(typeof BOUNDARY_TYPES)[number], string> = {
  WALL: "Tường",
  DOOR: "Cửa",
};

export const DOOR_STATUS_LABELS: Record<(typeof DOOR_STATUSES)[number], string> = {
  OPEN: "Mở",
  CLOSED: "Đóng",
};

export const BIN_NAMING_SCHEME_LABELS: Record<(typeof BIN_NAMING_SCHEMES)[number], string> = {
  SEQUENTIAL: "Số liên tục (01, 02…)",
  ROW_LETTER_COLUMN: "Chữ hàng + số cột (A01, B01…)",
};

/** Mã lỗi BE → câu tiếng Việt (map về field ở form; mã lạ dùng message của BE). */
export const WAREHOUSE_MAP_ERROR_MESSAGES: Record<string, string> = {
  WAREHOUSE_PREFIX_ALREADY_EXISTS: "Prefix này đã được kho khác dùng — chọn prefix khác.",
  LAYOUT_OUT_OF_BOUNDS: "Vượt ra ngoài khung bản đồ kho.",
  LAYOUT_OVERLAP: "Chồng lấn kệ hoặc khu vực đang dùng.",
  PICK_FACE_REQUIRED: "Kệ có bin cho lấy hàng phải có ít nhất một mặt lấy hàng.",
  SHELF_CODE_ALREADY_EXISTS: "Mã kệ đã có trong kho này.",
  AREA_CODE_ALREADY_EXISTS: "Mã khu vực đã có trong kho này.",
  ZONE_NAME_ALREADY_EXISTS: "Tên zone đã có trong kho này.",
  SHELF_LEVEL_HAS_BINS: "Tầng đã có bin — chỉ tự sinh cho tầng chưa có bin.",
  SHELF_CAPACITY_EXCEEDED: `Vượt giới hạn ${LIMITS.levelsPerShelfMax} tầng mỗi kệ hoặc ${LIMITS.binsPerLevelMax} bin mỗi tầng.`,
  OPTIMISTIC_LOCK:
    "Người khác vừa sửa bản đồ — thoát chế độ sửa để tải bản mới rồi làm lại phần chưa lưu.",
  AREA_TYPE_CHANGE_NOT_ALLOWED: "Khu chứa hàng không đổi được thành khu không chứa hàng.",
  WAREHOUSE_NOT_FOUND: "Không tìm thấy kho.",
  // Gộp địa chỉ kho 05/12: địa chỉ đặt một lần (409), tạo kho phải có điểm Goong (400)
  WAREHOUSE_ADDRESS_LOCKED: "Địa chỉ kho đã đặt và không đổi được",
  WAREHOUSE_ADDRESS_POINT_REQUIRED: "Chọn địa chỉ kho trên bản đồ Goong",
  // BR-04 — câu đầy đủ (kèm thùng) do `warehouseMapErrorMessage` dựng từ `details`; đây là câu khi thiếu details
  LOCATION_HOLDS_CARTONS: WAREHOUSE_HOLDS_CARTONS_LABELS.fallback,
  ...LOCATION_LABEL_ERROR_MESSAGES,
};

export const WAREHOUSE_MAP_UI_LABELS = {
  listTitle: "Danh mục kho",
  mapTitle: "Bản đồ kho",
  createTitle: "Khai báo kho mới",
  create: "Tạo kho",
  createAria: "Tạo mới kho",
  openMap: "Mở bản đồ",
  /** Gộp địa chỉ kho 05/12: kho chưa có toạ độ — đặt địa chỉ một lần. */
  noPoint: "Chưa có toạ độ",
  setAddress: "Đặt địa chỉ",
  setAddressOf: (prefix: string) => `Đặt địa chỉ kho ${prefix}`,
  searchPlaceholder: "Tìm theo prefix hoặc tên kho",
  summarySearch: "Tìm kiếm chính",
  statusFilter: "Trạng thái",
  // Lọc trên header cột (backoffice-erp-ui A5)
  statusSearch: "Tìm trạng thái…",
  statusEmpty: "Không có trạng thái phù hợp.",
  columnSearch: (label: string) => `Tìm theo ${label.toLocaleLowerCase("vi")}…`,
  summaryColumnSearch: "Tìm trong cột",
  pageScope: "Lọc trong trang đang xem",
  all: "Tất cả",
  listCaption: "kho",
  refetching: "Đang tải lại danh mục kho",
  refetchFailed: "Không tải lại được dữ liệu mới nhất — đang hiện bản đã tải trước đó.",
  loadFailedTitle: "Không tải được danh mục kho",
  noReadTitle: "Chưa được cấp quyền xem dữ liệu",
  noReadDescription: "Bạn chưa được cấp quyền xem danh mục kho. Liên hệ quản trị để được cấp.",
  forbiddenDescription: "Tài khoản của bạn chưa được cấp quyền xem danh mục kho.",
  empty: {
    noDataTitle: "Chưa có kho",
    noDataDescription: "Khai báo kho đầu tiên để bắt đầu vẽ bản đồ và tạo vị trí lưu trữ.",
    noResultsDescription: "Không có kho nào khớp từ khoá hoặc bộ lọc hiện tại.",
  },
  column: {
    prefix: "Prefix",
    name: "Tên kho",
    address: "Địa chỉ",
    mapSize: "Khung bản đồ",
    status: "Trạng thái",
    actions: "Thao tác",
  },
  field: {
    prefix: "Prefix mã vị trí",
    name: "Tên kho",
    address: "Địa chỉ kho",
    returnAddress: "Địa chỉ hoàn hàng",
    mapUnit: "Đơn vị bản đồ",
    mapWidth: "Chiều rộng (m)",
    mapHeight: "Chiều dài (m)",
  },
  form: {
    discardTitle: "Bỏ thay đổi?",
    discardDescription: "Chưa lưu",
    discard: "Bỏ thay đổi",
    sectionGeneral: "Thông tin chung",
    sectionMap: "Khung bản đồ",
    // BR-10 / BR-13: prefix mở đầu mọi mã vị trí, không đổi sau khi tạo — câu ngắn để không chiếm chỗ
    prefixHint: `A–Z, 0–9, ≤ ${LIMITS.prefixMax} ký tự. Không đổi được.`,
    returnAddressHint: "Để trống nếu hàng hoàn về đúng địa chỉ kho.",
    /** Gộp địa chỉ kho 05/12: địa chỉ chọn trên Goong, đặt một lần — hint cạnh ô + hỏi lại trước khi lưu. */
    addressHint: "Không đổi được",
    addressConfirmDescription: "Địa chỉ không đổi được",
    createConfirmTitle: "Tạo kho?",
    addressConfirmTitle: "Lưu địa chỉ?",
    addressConfirm: "Lưu địa chỉ",
    coordinates: "Toạ độ",
    mapUnitHint: "Chỉ hỗ trợ mét; không đổi được sau khi tạo.",
    mapHint: "Gốc toạ độ ở góc trên-trái. Khung chỉ thu nhỏ được tới phạm vi bố cục hiện có.",
    previewTitle: "Xem trước khung",
    previewEmpty: "Chưa có khung",
    locationExample: "Ví dụ mã bin",
    submit: "Tạo kho",
    cancel: "Huỷ",
  },
  map: {
    view2d: "2D",
    view3d: "3D",
    viewToggle: "Chế độ xem",
    zoomIn: "Phóng to (+)",
    zoomOut: "Thu nhỏ (−)",
    zoomReset: "Vừa khung (0)",
    zoomGroup: "Điều khiển bản đồ",
    hand: "Bàn tay — kéo bản đồ (H)",
    showInactive: (count: number) => `Hiện vị trí ngừng dùng (${count})`,
    help: "Chú giải & phím tắt (?)",
    helpTitle: "Chú giải, số liệu & phím tắt",
    shortcutsView: "Phím tắt — xem bản đồ",
    shortcutsEdit: "Phím tắt — chế độ sửa",
    clickHint: "Bấm vào kệ hoặc khu vực trên bản đồ để xem chi tiết.",
    fullscreen: "Xem toàn màn hình (F)",
    exitFullscreen: "Thoát toàn màn hình (Esc)",
    disclaimer: "Bản đồ chỉ mang tính trực quan — nguồn sự thật của tồn kho là tồn theo vị trí.",
    webglFallback: "Trình duyệt không hỗ trợ 3D (WebGL) — đang hiện bản đồ 2D.",
    loading3d: "Đang dựng cảnh 3D…",
    scene: {
      focusLabel: (code: string) => `Đang xem ${code}`,
      stockTitle: "Hàng trên kệ",
      stockLoading: "Đang tải hàng trên kệ…",
      stockFailed: "Không tải được tồn của kệ.",
      stockEmpty: "Kệ chưa có hàng.",
      stockHidden: "đang kiểm kê",
      stockMore: (count: number) => `… và ${count} dòng khác`,
      stockNote:
        "Vị trí thùng trong ô là cách xếp tham khảo; số thùng, mã LPN và kích thước là thật — chỉ mang tính trực quan.",
      packingLoading: "Đang tải thùng của kệ…",
      packingFailed: "Không tải được thùng của kệ — cảnh chưa vẽ thùng.",
      packingForbidden: "Bạn không có quyền xem thùng — cảnh không vẽ thùng.",
      // docs 20 BR-07: người đếm mù không được biết sổ
      packingCounted: (bins: string) => `${bins} ô đang kiểm kê — không hiện thùng.`,
      packingUndrawable: (bins: string) => `${bins} ô chưa có kích thước — không vẽ được thùng.`,
      packingLeft: (cartons: string) =>
        `${cartons} thùng không vẽ được (chưa đo kích thước hoặc không còn chỗ trong ô).`,
      overviewStockPartial: (shown: string, total: string) =>
        `Kho có ${total} dòng tồn — đang vẽ thùng cho ${shown} dòng đầu (hiển thị một phần).`,
      overviewStockFailed: "Không tải được tồn cả kho — toàn cảnh chưa vẽ thùng hàng.",
      overviewPackingFailed: "Không tải được thùng của kho — toàn cảnh chưa vẽ thùng hàng.",
      overviewPackingForbidden: "Bạn không có quyền xem thùng — toàn cảnh không vẽ thùng hàng.",
      openDetail: "Xem chi tiết",
      overview: "Toàn cảnh (0)",
      showStock: "Xem hàng trên kệ",
      hideStock: "Ẩn hàng trên kệ",
    },
    emptyLayout: "Kho chưa có gì trên bản đồ. Bắt đầu bằng tường bao, khu vực rồi tới kệ.",
    loadFailedTitle: "Không tải được bản đồ kho",
    noReadDescription: "Bạn chưa được cấp quyền xem bản đồ kho (warehouse-locations:READ).",
    legend: "Chú giải",
    // docs 06 BR-08: mặt kệ không mở để lấy hàng
    closedFace: "Thanh chắn vàng (3D): mặt kệ không lấy hàng",
    stats: {
      shelves: "Kệ",
      bins: "Bin",
      usableBins: "Bin dùng được",
      areas: "Khu vực",
    },
    canvasLabel: (name: string) => `Bản đồ 2D kho ${name}`,
    inactiveWarehouse: "Kho đang ngưng — mọi vị trí đọc là Inactive.",
  },
  /** Lộ trình chuyến cất trên mặt bằng 2D (docs 05 §4.5 bước 14). */
  route: {
    label: "Lộ trình trên bản đồ kho",
    start: (code: string | null) => (code ? `Xuất phát — ${code}` : "Xuất phát"),
    stop: (sequence: number, code: string, state: "done" | "next" | "todo") =>
      `Điểm ${sequence} — ${code}${state === "done" ? " — đã cất xong" : state === "next" ? " — nên tới tiếp" : ""}`,
    legendStart: "Xuất phát",
    legendNext: "Nên tới tiếp",
    legendDone: "Đã cất xong",
    /** Nơi BE sắp các điểm dừng còn lại (bin vừa cất) khi khác khu nguồn — chặng 1 đi từ đây (BE #410). */
    origin: (code: string | null) => (code ? `Vừa cất — ${code}` : "Vừa cất"),
    legendOrigin: "Vừa cất",
    // docs 05 §4.5 ⚠️ C46: thứ tự vẫn theo khoảng cách Manhattan (BR-17); đường đi BE ước lượng từ bản đồ (BE #410)
    noRead: "Cần quyền xem bản đồ kho (warehouse-locations:READ) để thấy lộ trình trên bản đồ.",
    loadFailed: "Không tải được bản đồ kho — xem lộ trình theo danh sách điểm dừng.",
    shelfTitle: (code: string) => `Kệ ${code}`,
    shelfCount: (count: number) => (count > 0 ? `${count} bin cần tới` : "Không có bin cần tới"),
    binTarget: (code: string, sequence: number) => `Điểm ${sequence} — ${code}: mở quét`,
  },
  /** Chọn vị trí trên mặt bằng 2D — vd vị trí đích của lệnh chuyển thùng (docs 11 §4.1 bước 1–2). */
  pick: {
    label: "Chọn vị trí trên bản đồ kho",
    legendMarked: "Vị trí hiện tại của thùng",
    legendPicked: "Vị trí đích đã chọn",
    legendSuggested: "Bin gợi ý (đậm nhất = hạng nhất)",
    shelfBins: (code: string) => `Bin của kệ ${code}`,
    bin: (code: string, marked: boolean, pickable: boolean, rank: number | null = null) =>
      `${code}${marked ? " — đang chứa thùng" : ""}${rank === null ? "" : ` — gợi ý #${rank}`}${pickable ? "" : " — không chọn được"}`,
    rank: (rank: number) => `#${rank}`,
    noBins: "Kệ này chưa có bin.",
    notPickable: (code: string) => `${code} không chọn được làm đích.`,
    noRead: "Cần quyền xem bản đồ kho (warehouse-locations:READ) để chọn vị trí trên bản đồ.",
    loadFailed: "Không tải được bản đồ kho — nhập hoặc quét mã vị trí.",
  },
  panel: {
    title: "Chi tiết",
    shelf: "Kệ",
    area: "Khu vực",
    code: "Mã",
    name: "Tên",
    zone: "Zone",
    noZone: "Không thuộc zone",
    status: "Trạng thái",
    effectiveStatus: "Trạng thái hiệu lực",
    footprint: "Vị trí · kích thước",
    rotation: "Góc xoay",
    pickFaces: "Mặt lấy hàng",
    noPickFace: "Không có",
    obstacle: "Vật cản",
    levels: "Tầng",
    level: (index: number) => `Tầng ${index}`,
    /** Chữ nhỏ trên số tầng ở mặt đứng kệ. */
    levelShort: "Tầng",
    binQr: (code: string) => `QR ${code}`,
    binBarcode: (code: string) => `Mã vạch ${code}`,
    openBin: (code: string) => `Xem hàng và thùng trong ${code}`,
    /** Trạng thái hiệu lực chỉ hiện khi khác trạng thái gốc (vd kệ đang dùng nhưng zone ngừng). */
    effectiveAs: (status: string) => `Hiệu lực: ${status}`,
    size: "Kích thước",
    position: "Vị trí",
    noLevels: "Kệ chưa có tầng.",
    routeTarget: (code: string) => `${code} — ô kệ cần cất trong chuyến`,
    noBins: "Chưa có bin",
    locationCode: "Mã vị trí",
    usable: "Dùng được",
    notUsable: "Không dùng được",
    nonStorage: "Không phải vị trí tồn kho",
    changeStatus: "Đổi trạng thái",
    // Cụm trạng thái trên header dialog: chấm hiện tại là nút mở danh sách, chọn xong mới "Áp dụng"
    moveTo: "Chuyển sang",
    applyStatus: "Áp dụng",
    cancelStatus: "Bỏ chọn trạng thái mới",
    changeStatusFrom: (current: string) => `Trạng thái ${current} — bấm để đổi`,
    close: "Đóng",
  },
  faces: { north: "Bắc", east: "Đông", south: "Nam", west: "Tây" },
  actions: {
    addZone: "Thêm zone",
    addShelf: "Thêm kệ",
    addArea: "Thêm khu vực",
    addBoundary: "Thêm tường / cửa",
    deleteBoundary: "Xoá",
  },
  editor: {
    zoneTitle: "Thêm zone",
    zoneNew: "Zone mới",
    zoneName: "Tên zone",
    zoneColor: "Màu hiển thị",
    shelfTitle: "Thêm kệ",
    shelfDescription:
      "Tạo kệ, các tầng rồi tự sinh bin theo lưới hàng × cột. Mã kệ không đổi được sau khi tạo.",
    areaTitle: "Thêm khu vực",
    boundaryTitle: "Thêm tường / cửa",
    code: "Mã",
    name: "Tên",
    type: "Loại",
    description: "Mô tả",
    x: "X",
    y: "Y",
    width: "Rộng",
    length: "Dài",
    meter: "m",
    position: "Vị trí",
    size: "Kích thước",
    pickFacesHint: "Bấm cạnh của kệ để bật / tắt mặt lấy hàng.",
    obstacleHint: "Đường đi lấy / cất hàng sẽ vòng qua kệ này.",
    rotation: "Góc xoay",
    obstacle: "Là vật cản khi tìm đường",
    pickFaces: "Mặt lấy hàng",
    levelCount: "Số tầng",
    levelHeight: "Chiều cao mỗi tầng (m)",
    generateBins: "Tự sinh bin",
    rowCount: "Số hàng",
    columnCount: "Số cột",
    namingScheme: "Kiểu đặt mã",
    binType: "Loại ô",
    maxWeight: "Tải trọng tối đa (kg)",
    pickable: "Cho phép lấy hàng",
    putawayTarget: "Cho phép cất hàng",
    binPreview: (rows: number, columns: number, w: string, l: string) =>
      `${rows * columns} bin mỗi tầng · mỗi bin ${w} × ${l} m`,
    startX: "Đầu X",
    startY: "Đầu Y",
    endX: "Cuối X",
    endY: "Cuối Y",
    passable: "Đi qua được",
    doorStatus: "Trạng thái cửa",
    none: "Không chọn",
    submit: "Lưu",
    cancel: "Huỷ",
    progressShelf: "Đang tạo kệ…",
    progressLevels: (done: number, total: number) => `Đang tạo tầng ${done}/${total}…`,
    progressBins: "Đang sinh bin…",
    partialShelf:
      "Kệ đã được tạo nhưng chưa xong tầng / bin — kệ vẫn có trên bản đồ, thêm phần còn lại sau.",
  },
  edit: WAREHOUSE_MAP_EDIT_LABELS,
  print: LOCATION_LABEL_PRINT_LABELS,
  holdsCartons: WAREHOUSE_HOLDS_CARTONS_LABELS,
  workspace: WAREHOUSE_WORKSPACE_LABELS,
  validation: {
    codeFormat: `Chỉ gồm A–Z, 0–9, tối đa ${LIMITS.codeMax} ký tự, không có "-".`,
    prefixFormat: `Chỉ gồm A–Z, 0–9, tối đa ${LIMITS.prefixMax} ký tự, không có "-".`,
    required: "Bắt buộc nhập.",
    positive: "Phải lớn hơn 0.",
    nonNegative: "Không được âm.",
    fraction: `Tối đa ${LIMITS.measureFractionDigits} chữ số thập phân — hệ thống không làm tròn.`,
    tooLong: (max: number) => `Tối đa ${max} ký tự.`,
    outOfBounds: "Nằm ngoài khung bản đồ kho.",
    overlap: (code: string) => `Chồng lấn với ${code} đang dùng.`,
    pickFaceRequired: "Bin cho lấy hàng cần ít nhất một mặt lấy hàng.",
    levelsMax: `Tối đa ${LIMITS.levelsPerShelfMax} tầng mỗi kệ.`,
    binsMax: `Hàng × cột tối đa ${LIMITS.binsPerLevelMax} bin mỗi tầng.`,
    letterRowsMax: `Kiểu chữ hàng tối đa ${LIMITS.letterRowsMax} hàng (A–Z).`,
    colorFormat: "Màu dạng #RRGGBB.",
    boundaryZero: "Điểm đầu và điểm cuối phải khác nhau.",
    zoneNameTaken: "Tên zone đã có trong kho này.",
    codeTaken: "Mã đã có trong kho này.",
  },
} as const;

export const WAREHOUSE_MAP_TOAST_MESSAGES = {
  warehouseCreated: "Đã tạo kho — bắt đầu vẽ bản đồ",
  addressSet: "Đã đặt địa chỉ kho",
  zoneCreated: "Đã thêm zone",
  shelfCreated: "Đã thêm kệ",
  areaCreated: "Đã thêm khu vực",
  boundaryCreated: "Đã thêm tường / cửa",
  boundaryDeleted: "Đã xoá tường / cửa",
  statusChanged: "Đã đổi trạng thái",
  ...WAREHOUSE_MAP_EDIT_TOASTS,
} as const;
