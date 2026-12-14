/**
 * Nhãn, thông báo và lỗi của màn Kế hoạch xếp xe (SCRUM-287 PR F4, BE PR #161 `LoadPlanController`).
 * `UI_LABELS.loadPlan` / `TOAST_MESSAGES.loadPlan` trỏ về đây. Nhãn khung 3D và bảng xếp hàng nằm ở
 * `labels-load-planning.ts`.
 */

import { LOAD_PLAN_EDITOR_LABELS } from "./labels-load-plan-editor";
import { LOAD_PLAN_LIMITS } from "./numbers";

import type {
  LoadPlanEstimateFlag,
  LoadPlanSelectionMode,
  LoadPlanStatus,
  LoadPlanUnplacedReason,
} from "./statuses";

/** BE `LoadPlanStatus` — hiển thị đúng ngữ nghĩa docs 09 §5. */
export const LOAD_PLAN_STATUS_LABELS: Record<LoadPlanStatus, string> = {
  DRAFT: "Bản nháp",
  PLANNED: "Đã tính xếp",
  CONFIRMED: "Đã chốt",
  DISPATCHED: "Đã xuất xe",
  CANCELLED: "Đã huỷ",
};

/** BE `SelectionMode` kèm câu giải thích dưới ô chọn (bảng "Chế độ chọn xe", docs 09 §4.2). */
export const LOAD_PLAN_MODE_LABELS: Record<LoadPlanSelectionMode, string> = {
  SINGLE_TYPE: "Một loại xe",
  FEWEST_VEHICLES: "Ít xe nhất",
  KEEP_LINES: "Giữ nguyên dòng",
  PRIORITY_FILL: "Ưu tiên + hàng chèn",
  OVER_CAPACITY: "Vượt sức chứa",
};

export const LOAD_PLAN_MODE_HINTS: Record<LoadPlanSelectionMode, string> = {
  SINGLE_TYPE: "Chọn loại xe xếp tốt nhất rồi dùng bao nhiêu xe loại đó tuỳ cần.",
  FEWEST_VEHICLES: "Trộn các loại xe đã chọn sao cho tổng số xe ít nhất.",
  KEEP_LINES: "Các kiện cùng một dòng hàng của đơn đi chung một xe.",
  PRIORITY_FILL:
    "Hàng chính quyết định cần bao nhiêu xe; dòng tick là hàng chèn chỉ chèn vào chỗ trống còn lại.",
  OVER_CAPACITY: "Xếp tối đa những kiện vừa với số xe sẵn có và báo phần phải bỏ lại.",
};

/** Lý do một kiện chưa xếp được (BE `LoadPlanUnplacedReason`). */
export const LOAD_PLAN_UNPLACED_REASON_LABELS: Record<LoadPlanUnplacedReason, string> = {
  TOO_LARGE: "Quá lớn: không loại xe nào đã chọn chứa nổi",
  TOO_HEAVY: "Quá nặng so với tải trọng xe",
  NO_VEHICLE_AVAILABLE: "Hết xe của loại phù hợp",
  NO_SPACE: "Không còn chỗ trên xe",
  SEARCH_CUT_OFF: "Dừng do hết thời gian tính",
  MANUAL: "Được bỏ ra khỏi xe thủ công",
};

/** Cờ so với ước lượng (`vsEstimate.flags`) — chỉ để tham khảo. */
export const LOAD_PLAN_ESTIMATE_FLAG_LABELS: Record<LoadPlanEstimateFlag, string> = {
  NO_ESTIMATE: "Có đơn chưa có ước lượng nên không so được",
  ESTIMATE_INCOMPLETE: "Ước lượng bỏ sót dòng hàng vì thiếu kích thước",
  ESTIMATE_UNPLACED: "Chính ước lượng cũng không xếp hết thùng",
  MORE_VEHICLES: "Dùng nhiều xe hơn ước lượng",
  FEWER_VEHICLES: "Dùng ít xe hơn ước lượng",
  MORE_PARCELS: `Nhiều kiện hơn ước lượng (trên ${LOAD_PLAN_LIMITS.estimateTolerancePct}%)`,
  FEWER_PARCELS: `Ít kiện hơn ước lượng (quá ${LOAD_PLAN_LIMITS.estimateTolerancePct}%)`,
  VOLUME_ABOVE: `Thể tích vượt ước lượng trên ${LOAD_PLAN_LIMITS.estimateTolerancePct}%`,
  WEIGHT_ABOVE: `Khối lượng vượt ước lượng trên ${LOAD_PLAN_LIMITS.estimateTolerancePct}%`,
};

export const LOAD_PLAN_UI_LABELS = {
  /** Trình soạn xếp tay (PR F5). */
  editor: LOAD_PLAN_EDITOR_LABELS,
  /** Kế hoạch cho lệnh chuyển kho (PR F9, LP-9). */
  pageTitle: "Kế hoạch xếp xe",
  create: "Lập kế hoạch xếp xe",
  searchPlaceholder: "Tìm theo mã kế hoạch",
  statusFilter: "Trạng thái",
  warehouseFilter: "Kho",
  warehouseSearch: "Tìm kho",
  warehouseEmpty: "Không có kho nào khớp.",
  summarySearch: "Tìm kiếm chính",
  all: "Tất cả",
  clearFilters: "Bỏ bộ lọc",
  listCaption: "kế hoạch",
  refetching: "Đang tải lại danh sách kế hoạch",
  refetchFailed: "Không tải lại được dữ liệu mới nhất — đang hiện bản đã tải trước đó.",
  loadFailedTitle: "Không tải được danh sách kế hoạch",
  noReadTitle: "Bạn không có quyền xem kế hoạch xếp xe",
  noReadDescription: "Tài khoản của bạn chưa được cấp quyền đọc kế hoạch xếp xe.",
  forbiddenDescription: "Tài khoản của bạn chưa được cấp quyền truy cập kế hoạch xếp xe.",
  noCreateTitle: "Bạn không có quyền lập kế hoạch xếp xe",
  noCreateDescription: "Cần quyền xem và lập kế hoạch xếp xe. Liên hệ quản lý kho để được cấp.",
  notFoundTitle: "Không tìm thấy kế hoạch xếp xe",
  notFoundDescription: "Kế hoạch không tồn tại, hoặc nằm ngoài kho bạn phụ trách.",
  empty: {
    noDataTitle: "Chưa có kế hoạch xếp xe",
    noDataDescription: "Lập kế hoạch từ các lô giao nguyên xe đang chờ xuất.",
    noResultsDescription: "Không có kế hoạch nào khớp bộ lọc hiện tại.",
  },
  column: {
    code: "Mã kế hoạch",
    status: "Trạng thái",
    mode: "Chế độ",
    shipments: "Lô giao",
    vehicles: "Số xe",
    packages: "Số kiện",
    unplaced: "Chưa xếp",
    createdAt: "Tạo lúc",
    actions: "Thao tác",
    viewDetail: "Xem chi tiết",
    calculate: "Tính xếp xe",
    calculating: "Đang tính…",
    openLoad: "Mở chuyến xe",
  },
  createForm: {
    title: "Lập kế hoạch xếp xe",
    back: "Về danh sách",
    warehouse: "Kho",
    warehousePlaceholder: "Chọn kho",
    shipmentsTitle: "Lô giao chờ xuất",
    shipmentsEmpty: "Chưa có lô giao nguyên xe nào đang chờ xuất.",
    /** Cột kho của bảng lô chờ xuất (màn lập mới, lô của mọi kho được xem). */
    warehouseColumn: "Kho",
    /** Dòng "Kho xuất" khi kho đã khoá theo lô đầu tiên được chọn (nhãn kho = "mã · tên"). */
    exportWarehouseLocked: (warehouse: string) => `Kho xuất: ${warehouse} (theo lô đã chọn)`,
    /** Dòng "Kho xuất" khi chỉ một kho có lô chờ xuất — kho tự được chọn, chưa cần chọn lô. */
    exportWarehouseOnly: (warehouse: string) => `Kho xuất: ${warehouse}`,
    /** Lý do lô bị khoá khi đã chọn lô của kho khác (một kế hoạch chỉ xuất từ một kho). */
    otherWarehouse: "Khác kho — lập kế hoạch riêng",
    candidatesFailed: "Không tải được danh sách lô giao.",
    selectAll: "Chọn tất cả",
    clearAll: "Bỏ chọn",
    selectFirst: (limit: number) => `Chọn ${limit} lô sớm nhất`,
    overLimit: (total: number, limit: number) =>
      `Kho có ${total} lô chờ xuất nhưng một kế hoạch chỉ nhận tối đa ${limit} lô. Dùng ô tìm để chọn lô cần đi, hoặc "Chọn ${limit} lô sớm nhất"; số còn lại để cho kế hoạch sau.`,
    shipmentCode: "Lô giao",
    order: "Đơn hàng",
    customer: "Khách hàng",
    province: "Tỉnh giao",
    packageCount: "Số kiện",
    weight: "Khối lượng",
    volume: "Thể tích",
    readyAt: "Sẵn sàng lúc",
    partialAllowed: "Cho giao một phần",
    partialNotAllowed: "Phải đi đủ cả đơn",
    inOtherPlans: (count: number) => `${count} kiện đang ở kế hoạch khác`,
    selectedSummary: (shipments: number, packages: number) =>
      `Đã chọn ${shipments} lô · ${packages} kiện`,
    /** Nối sau `selectedSummary`: tổng tải đang chọn để so với tải trọng xe. */
    selectedLoad: (weight: string, volume: string) => ` · ${weight} kg · ${volume} m³`,
    searchPlaceholder: "Tìm theo mã lô giao, số đơn, khách hàng hoặc tỉnh giao",
    searchEmpty: "Không có lô nào khớp.",
    vehicleTypesTitle: "Loại xe",
    vehicleTypesHintEstimated: "Đã chọn sẵn loại xe theo ước tính tải của đơn (sửa được).",
    recommended: "Gợi ý",
    vehicleTypesOthers: "Một xe không chở hết tải này — phải dùng nhiều xe",
    vehicleTypesFailed: "Không tải được danh mục loại xe.",
    vehicleTypesEmpty: "Chưa có loại xe nào đang dùng.",
    /** Dòng phụ của thẻ loại xe: lòng xe dài × rộng × cao (m) = thể tích (m³) · tải trọng (kg). */
    typeSpec: (size: string, volume: string, payload: string) =>
      `${size} m = ${volume} m³ · ${payload} kg`,
    /** Một xe chở hết tải đã chọn; `percent` = tỷ lệ lấp đầy lớn hơn giữa thể tích và tải trọng. */
    fitOne: (percent: string) => `1 xe · lấp đầy ${percent}%`,
    /** Một xe không chở hết: ước tính số xe loại này cần. */
    needVehicles: (count: number) => `Cần ${count} xe loại này`,
    fitFillAria: (percent: number) => `Lấp đầy ${percent}%`,
    /** Khối "Hàng đã chọn" dưới tiêu đề Loại xe. */
    cargoTitle: "Hàng đã chọn",
    cargoShipments: (count: number) => `${count} lô`,
    cargoPackages: (count: number) => `${count} kiện`,
    cargoVolume: (volume: string) => `${volume} m³`,
    cargoWeight: (weight: string) => `${weight} kg`,
    cargoLargestParcel: (size: string) => `Kiện lớn nhất ${size} m`,
    /** BR-12: số xe thật do BE tính. */
    cargoEstimateHint:
      "Ước tính theo thể tích và tải trọng; số xe thật do hệ thống tính khi tạo kế hoạch.",
    /** Nút mở các loại xe ít dùng (container / loại ngoài danh sách gọn) — nội dung phụ thu gọn mặc định. */
    moreTypes: (count: number) => `Xem thêm ${count} loại`,
    fewerTypes: "Thu gọn",
    modeTitle: "Chế độ chọn xe",
    /** Dòng "Còn thiếu" dưới nút tạo kế hoạch (R7): nêu từng việc chưa làm. */
    missingPrefix: "Còn thiếu",
    missingShipments: "chọn ít nhất một lô giao",
    missingVehicleTypes: "chọn ít nhất một loại xe",
    fillTitle: "Hàng chèn",
    fillHint:
      "Tick dòng đơn là hàng chèn; dòng không tick là hàng chính. Hàng chèn không mở thêm xe, phần không vừa chờ kế hoạch sau.",
    fillEmpty: "Chọn lô giao để thấy các dòng đơn.",
    fillLine: (shipmentCode: string, sku: string, packages: number, productName?: string) =>
      [shipmentCode, sku, productName, `${packages} kiện`].filter(Boolean).join(" · "),
    fillAria: (shipmentCode: string, sku: string) => `Hàng chèn: ${shipmentCode} · ${sku}`,
    note: "Ghi chú",
    notePlaceholder: "Ghi chú cho kế hoạch (không bắt buộc)",
    submit: "Tạo và tính xếp xe",
    submitting: "Đang tính xếp xe…",
    errorTitle: "Chưa lập được kế hoạch",
    calcFailed: (message: string) =>
      `Đã tạo kế hoạch nhưng chưa tính được xếp xe: ${message} Mở kế hoạch để tính lại.`,
  },
  /** Chú giải màu kiện ở khung 3D: một dòng mỗi (đơn, loại thùng). */
  boxLegend: {
    order: "Đơn hàng",
    carton: "Thùng",
    packages: "Số kiện",
    product: "Mặt hàng",
    noOrder: "—",
    /** Tên thùng khi dữ liệu chưa có tên đơn vị đóng gói: lấy theo kích thước (cm). */
    cartonBySize: (size: string) => `Thùng ${size} cm`,
    /** Nút con mắt ở cuối dòng: mở danh sách mã kiện (LPN) của dòng. */
    viewCodes: (carton: string) => `Xem mã kiện của ${carton}`,
    codesTitle: (count: number) => `${count} kiện (LPN)`,
    copyAll: "Sao chép tất cả",
    /** Một mặt hàng chung cho mọi dòng: ghi một lần dưới bảng. */
    singleProduct: (name: string) => `Mặt hàng: ${name}`,
  },
  detail: {
    general: "Thông tin chung",
    code: "Mã kế hoạch",
    status: "Trạng thái",
    warehouse: "Kho",
    /** Không tra được tên kho (danh mục kho bị từ chối) — không hiện UUID. */
    unknownWarehouse: "—",
    mode: "Chế độ chọn xe",
    shipments: "Lô giao",
    vehicleTypes: "Loại xe cho phép",
    createdAt: "Tạo lúc",
    calculatedAt: "Tính lúc",
    confirmedAt: "Chốt lúc",
    reopenedAt: "Mở lại lúc",
    cancelledAt: "Huỷ lúc",
    dispatchedAt: "Xuất xe lúc",
    reason: "Lý do",
    note: "Ghi chú",
    moreInfo: "Thêm thông tin",
    /** Ô trống của bản nháp chưa tính xếp xe: số lô · số kiện của kế hoạch. */
    notCalculatedTitle: (shipments: number, packages: number) =>
      `Chưa tính xếp xe · ${shipments} lô · ${packages} kiện`,
    dispatchLoad: "Chuyến xe",
    refetchFailed: "Không tải lại được kế hoạch — đang hiện bản đã tải trước đó.",
    viewOnly: "Bạn chỉ có quyền xem kế hoạch này.",
    dismiss: "Đóng",
    finalState: "Kế hoạch đã kết thúc, chỉ còn xem.",
    noVehicles: "Chưa có xe nào: tính xếp xe để xem bố cục.",
    calculating: "Đang tính xếp xe… có thể mất vài giây, kết quả hiện ngay khi xong.",
    layoutsFailed: "Không tải được bố cục xếp xe.",
    tabs: { loading: "Xếp xe", reconciliation: "Đối chiếu" },
    tabsAria: "Nội dung kế hoạch",
    actions: {
      calculate: "Tính xếp xe",
      calculating: "Đang tính…",
      recalculate: "Tính lại xe",
      editInputs: "Đổi loại xe / chế độ",
      changeVehicle: "Đổi loại xe / chế độ",
      confirm: "Chốt kế hoạch",
      reopen: "Mở lại",
      cancel: "Huỷ kế hoạch",
      acknowledge: "Để lại các kiện chưa xếp",
      removeShipment: "Gỡ lô giao",
      more: "Thao tác khác",
    },
    /** Một dòng của kế hoạch đã chốt: "Chuyến xe: LD-… · trạng thái" + nút mở chuyến. */
    confirmed: {
      loads: "Chuyến xe",
      open: "Mở chuyến xe",
    },
    /** Dòng ngay dưới nút "Chốt kế hoạch" khi nút đang khoá (R7): việc phải làm trước, ngắn, không lặp thông báo đầu trang. */
    confirmBlocked: {
      noVehicles: "Chưa chốt được: chưa có xe nào — tính xếp xe trước.",
      needsRecalculation: "Chưa chốt được: còn xe cần tính lại — mở xe đó rồi bấm Tính lại xe.",
      unplacedPending: "Chưa chốt được: còn kiện chưa xếp — xác nhận để lại, hoặc đưa vào xe.",
    },
    needsRecalculation: "Cần tính lại",
    needsRecalculationAlert:
      "Có xe vừa bị bỏ kiện (gỡ lô giao hoặc đơn bị huỷ): tính lại xe đó trước khi chốt.",
    vehicleSwitcher: "Chọn xe",
    /** Tên truy cập của nút "▾" trong thanh thao tác của xe (nút split). */
    vehicleMoreActions: "Thao tác khác với xe",
    vehicleTitle: (seq: number, code: string) => `Xe #${seq} · ${code}`,
    vehicleWeightFill: "Tải trọng",
    unplaced: {
      title: "Kiện chưa xếp",
      acknowledged: "Đã xác nhận để lại các kiện này ở khu chờ xuất.",
      pending: "Cần xác nhận để lại các kiện này trước khi chốt.",
      parcel: "Kiện",
      dimensions: "D×R×C (cm)",
      weight: "Khối lượng (kg)",
      reasonColumn: "Lý do",
      selectToReturn: "Chọn để đưa lại vào xe",
      /** Chưa có lần tính nào: BE chỉ ghi lý do khi tính xong, nên kế hoạch nháp không có lý do. */
      notCalculated: "Chưa tính xếp xe",
      parcelCount: (count: number) => `${count} kiện`,
      weightEach: (weight: string) => `${weight} kg/kiện`,
      weightTotal: (weight: string) => `tổng ${weight} kg`,
      viewCodes: (count: number) => `Xem ${count} mã`,
      selectedOfGroup: (selected: number, total: number) => `đã chọn ${selected}/${total}`,
      selectGroupToReturn: (name: string, count: number) =>
        `Chọn cả ${count} kiện ${name} để đưa lại vào xe`,
      codesTitle: (name: string, count: number) => `${count} mã kiện: ${name}`,
      codesDescription: "Mã kiện của các kiện giống nhau này; bấm biểu tượng để sao chép từng mã.",
      copyAll: (count: number) => `Sao chép cả ${count} mã`,
      close: "Đóng",
      returnToVehicle: (seq: number) => `Đưa lại vào xe #${seq}`,
      returnHint: "Tính lại riêng xe đang xem, thêm các kiện đã chọn ở khay.",
      kitNote: "Một kiện của bộ kéo theo cả bộ.",
    },
    reconciliation: {
      /** Tên truy cập của bảng (không hiện thành tiêu đề: trùng tên tab); `scope` là tiêu đề cột đầu. */
      pieceCheck: "Đối chiếu số kiện",
      scope: "Phạm vi",
      balanced: "Khớp",
      unbalanced: "Lệch",
      scopePlan: "Toàn kế hoạch",
      scopeShipment: "Theo lô giao",
      scopeOrder: "Theo đơn hàng",
      packagesIn: "Kiện trong kế hoạch",
      placed: "Đã xếp",
      unplaced: "Chưa xếp",
      leftBehind: "Để lại khi chốt",
      notInPlan: "Ngoài kế hoạch",
      vsEstimate: "So với ước lượng",
      noEstimate: "Chưa có ước lượng nào để so (cờ chưa tính được).",
      noFlags: "Không có chênh lệch đáng kể so với ước lượng.",
      notEstimated: (count: number) => `${count} đơn chưa có ước lượng, chưa so được.`,
      vehiclesByType: "Số xe theo loại",
      vehiclesNotCompared:
        "Kế hoạch có nhiều đơn: số xe không so được, chỉ liệt kê số xe mỗi ước lượng cần.",
      estimated: "Ước lượng",
      actual: "Thực tế",
      delta: "Chênh",
      volume: "Thể tích",
      weight: "Khối lượng",
      cartons: "Thùng theo dòng hàng",
      orderEstimates: "Ước lượng theo đơn",
      line: "Dòng hàng",
      type: "Loại xe",
      order: "Đơn",
    },
  },
  /** Kết quả tính xếp xe chưa lưu (XEP-THU): chỉ lưu khi bấm "Lưu kết quả này". */
  preview: {
    running: "Đang tính xếp xe… có thể mất vài giây.",
    title: "Kết quả chưa lưu",
    inputsNote: "Lô, loại xe, chế độ mới chỉ lưu khi bấm “Lưu kết quả này”.",
    compareAria: "So sánh bản đang lưu với kết quả mới",
    colSaved: "Đang lưu",
    colPreview: "Kết quả mới",
    vehicles: "Số xe",
    placed: "Kiện đã xếp",
    unplaced: "Kiện chưa xếp",
    volumeFill: "Lấp đầy thể tích",
    weightFill: "Tải trọng",
    vehicleRow: (seq: number, what: string) => `Xe #${seq} — ${what}`,
    vehiclePieces: "số kiện",
    vehicleVolumeFill: "lấp đầy thể tích",
    vehicleWeightFill: "tải trọng",
    none: "—",
    save: "Lưu kết quả này",
    saving: "Đang lưu…",
    discard: "Bỏ, giữ bản cũ",
    viewAria: "Xem bản",
    viewPreview: "Kết quả mới",
    viewSaved: "Đang lưu",
    stale: "Kế hoạch vừa được đổi — kết quả này đã cũ.",
    expired: "Kết quả đã hết hạn.",
    retry: "Tính lại",
    acceptStale: "Chưa lưu: kế hoạch đã đổi hoặc kết quả đã hết hạn. Hãy tính lại.",
    saveNetwork: "Chưa lưu được vì mất kết nối. Kiểm tra mạng rồi bấm “Lưu kết quả này” lại.",
  },
  dialog: {
    acknowledge: {
      title: "Để lại các kiện chưa xếp",
      description:
        "Các kiện chưa xếp sẽ ở lại khu chờ xuất và trở về danh sách lô giao khi chốt kế hoạch. Đơn không cho giao một phần sẽ bị từ chối.",
      confirm: "Xác nhận để lại",
    },
    confirm: {
      title: "Chốt kế hoạch",
      /** Câu mô tả: số chuyến xe tạo ra; câu thứ hai chỉ khi còn kiện chưa xếp. */
      description: (vehicles: number) => `Tạo ${vehicles} chuyến xe chờ phân xe & tài xế.`,
      unplacedNote: (unplaced: number) => `${unplaced} kiện chưa xếp sẽ về khu chờ xuất.`,
      confirm: "Chốt kế hoạch",
    },
    reopen: {
      title: "Mở lại kế hoạch",
      description:
        "Đưa kế hoạch về trạng thái đã tính xếp và huỷ các chuyến xe đã tạo cho nó (kể cả chuyến đã phân xe). Chỉ làm được khi chưa xe nào bắt đầu xếp hàng.",
      confirm: "Mở lại",
      reason: "Lý do mở lại",
    },
    cancel: {
      title: "Huỷ kế hoạch",
      description:
        "Các kiện trở về khu chờ xuất và các chuyến xe đã tạo bị huỷ. Chỉ làm được khi chưa xe nào bắt đầu xếp hàng.",
      confirm: "Huỷ kế hoạch",
      reason: "Lý do huỷ",
    },
    editInputs: {
      title: "Sửa kế hoạch",
      confirm: "Lưu và tính lại xe",
      confirming: "Đang lưu và tính lại…",
      /** Kế hoạch đã có xe: chưa lưu gì, chỉ tính xếp xe với lựa chọn mới (kết quả lưu ở bước sau, XEP-THU). */
      calculate: "Tính xếp xe",
      calculating: "Đang tính…",
      /** Đã lưu đầu vào nhưng tính lỗi: kế hoạch ở bản nháp với đầu vào mới, tính lại bằng nút "Tính xếp xe". */
      calcFailed: (message: string) =>
        `Đã lưu thay đổi nhưng chưa tính lại được xe: ${message} Bấm "Tính xếp xe" để thử lại.`,
      inactiveDropped: (codes: string) =>
        `Loại xe ${codes} đã ngừng dùng nên không còn trong lựa chọn; chọn loại xe khác nếu cần.`,
    },
    removeShipment: {
      title: "Gỡ lô giao khỏi kế hoạch",
      description:
        "Kiện của lô giao về lại khu chờ xuất. Chỉ xe đang chở lô đó thay đổi: xe không còn kiện bị bỏ khỏi kế hoạch, xe còn kiện khác phải tính lại trước khi chốt.",
      confirm: "Gỡ lô giao",
      pick: "Lô giao cần gỡ",
      option: (code: string, order: string, packages: number) =>
        `${code} · đơn ${order} · ${packages} kiện`,
      required: "Chọn lô giao cần gỡ.",
    },
    keepOpen: "Quay lại",
  },
} as const;

export const LOAD_PLAN_TOAST_MESSAGES = {
  created: "Đã lập kế hoạch xếp xe",
  calculated: "Đã tính xếp xe",
  previewSaved: "Đã lưu kết quả tính xếp xe",
  vehiclePreviewSaved: "Đã lưu kết quả tính lại xe",
  acknowledged: "Đã xác nhận để lại các kiện chưa xếp",
  confirmed: "Đã chốt kế hoạch",
  reopened: "Đã mở lại kế hoạch",
  cancelled: "Đã huỷ kế hoạch",
  controlledCancelled: "Đã huỷ có kiểm soát kế hoạch — kiện còn trên xe cần quét dỡ xuống",
  vehicleDropped: "Đã bỏ xe khỏi kế hoạch — kiện của xe chờ kế hoạch mới",
  shipmentRemoved: "Đã gỡ lô giao khỏi kế hoạch — tính lại xe bị ảnh hưởng trước khi chốt",
  placementsSaved: "Đã lưu bố cục xếp tay",
} as const;

/** Mã lỗi BE (`ErrorCode`, PR #161) → câu tiếng Việt. `generic` là câu dự phòng. */
export const LOAD_PLAN_ERROR_MESSAGES = {
  generic: "Không thực hiện được. Vui lòng thử lại.",
  FORBIDDEN: "Bạn không có quyền thực hiện thao tác này.",
  OPTIMISTIC_LOCK:
    "Người khác vừa thay đổi kế hoạch này. Đã tải lại dữ liệu mới nhất — kiểm tra rồi thử lại.",
  LOAD_PLAN_NOT_FOUND: "Không tìm thấy kế hoạch xếp xe.",
  LOAD_PLAN_SHIPMENT_NOT_IN_PLAN: "Lô giao này không còn trong kế hoạch. Đã tải lại kế hoạch.",
  LOAD_PLAN_VEHICLE_NOT_FOUND: "Xe này không còn trong kế hoạch. Đã tải lại dữ liệu mới nhất.",
  LOAD_PLAN_PREVIEW_STALE: "Kế hoạch đã đổi sau khi tính. Hãy tính lại.",
  LOAD_PLAN_PREVIEW_NOT_FOUND: "Kết quả đã hết hạn, đã bỏ hoặc đã lưu. Hãy tính lại.",
  INVALID_LOAD_PLAN_TRANSITION:
    "Kế hoạch không làm được thao tác này ở trạng thái hiện tại. Đã tải lại dữ liệu mới nhất.",
  LOAD_PLAN_PACKAGE_TAKEN: "Một kiện của lô đã chọn đang nằm trong kế hoạch xếp xe khác.",
  LOAD_PLAN_PACKAGE_UNMEASURED:
    "Có kiện chưa có kích thước hoặc khối lượng: cân đo lại ở khâu đóng gói.",
  LOAD_PLAN_EMPTY: "Kế hoạch chưa có gì để tính hoặc chốt: chọn lô giao và loại xe trước.",
  LOAD_PLAN_UNPLACED_NOT_ACKNOWLEDGED:
    "Hãy xác nhận để lại các kiện chưa xếp trước khi chốt kế hoạch.",
  LOAD_PLAN_NEEDS_RECALCULATION:
    "Có xe vừa bị bỏ kiện (đơn bị huỷ): tính lại xe đó trước khi chốt.",
  LOAD_PLAN_LOADING_STARTED:
    "Một xe của kế hoạch đã bắt đầu xếp hàng nên không mở lại hay huỷ thường được nữa — quản lý kho dùng “Huỷ có kiểm soát”.",
  // SCRUM-474 UNLOAD-DESIGN
  LOAD_PLAN_VEHICLE_DISPATCHED:
    "Đã có xe của kế hoạch rời kho nên không huỷ cả kế hoạch được — huỷ có kiểm soát từng xe còn lại ở màn chuyến.",
  PACKAGE_UNLOAD_PENDING:
    "Có kiện còn nằm trên xe đã huỷ có kiểm soát — quét dỡ kiện xuống trước khi đưa vào kế hoạch mới.",
  // SCRUM-474 UNLOAD-REOPEN: đã huỷ có kiểm soát một xe thì kế hoạch coi như đã bắt đầu xếp hàng mãi mãi
  LOAD_PLAN_CONTROLLED_CANCELLED:
    "Kế hoạch đã có xe huỷ có kiểm soát nên không mở lại hay huỷ thường được nữa — quản lý kho dùng “Huỷ có kiểm soát”.",
  // SCRUM-474 UNLOAD-DROP: bỏ xe chưa xếp khỏi kế hoạch
  LOAD_PLAN_OTHER_VEHICLES_NOT_LEFT:
    "Còn xe khác của kế hoạch chưa rời kho — chỉ bỏ được xe khỏi kế hoạch khi mọi xe còn lại đã đi.",
  LOAD_PLAN_VEHICLE_SHARES_ORDER:
    "Xe này chở kiện của một đơn hoặc lệnh chuyển kho có kiện đã đi trên xe khác nên không bỏ khỏi kế hoạch được.",
  INVALID_LOAD_TRANSITION:
    "Chuyến của xe này đã đổi trạng thái (đã phân xe hoặc đã bàn giao) — tải lại rồi thử lại; xe đã phân thì bỏ phân xe trước.",
  PLACEMENT_RULE_VIOLATION:
    "Bố cục hiện có vi phạm quy tắc xếp hàng, nên chưa chốt được. Tính lại xe vi phạm.",
  PACKAGE_IN_LOAD_PLAN: "Kiện đang nằm trong kế hoạch xếp xe; bỏ kiện khỏi kế hoạch trước.",
  LOAD_MANAGED_BY_PLAN: "Chuyến xe này thuộc một kế hoạch xếp xe; thay đổi qua kế hoạch.",
  VEHICLE_TYPE_INACTIVE: "Có loại xe đã ngừng dùng: bỏ chọn loại đó rồi thử lại.",
  SHIPMENT_STATE_CONFLICT: "Có lô giao không còn chờ xuất. Tải lại danh sách lô rồi chọn lại.",
  SHIPMENT_NOT_FOR_LOAD: "Có lô giao không phải lô giao nguyên xe, hoặc thuộc kho khác.",
  ORDER_PARTIAL_SHIPMENT_NOT_ALLOWED:
    "Đơn không cho giao một phần mà kế hoạch để lại một phần kiện của đơn: xếp đủ hoặc nhờ Sales cho phép giao một phần.",
  WAREHOUSE_NOT_FOUND: "Không tìm thấy kho đã chọn. Chọn lại kho.",
  VEHICLE_TYPE_NOT_FOUND: "Có loại xe không còn trong danh mục: bỏ chọn loại đó rồi thử lại.",
  SHIPMENT_NOT_FOUND: "Có lô giao không còn tồn tại: tải lại danh sách lô rồi chọn lại.",
  CONFLICT:
    "Mã yêu cầu này đã dùng cho một kế hoạch khác (kho hoặc nội dung khác). Bấm thử lại để gửi với mã mới.",
  OUT_OF_DATA_SCOPE: "Kho này nằm ngoài phạm vi kho bạn phụ trách.",
  /** `VALIDATION_FAILED` kèm mã trường `LOAD_PLAN_PACKAGE_NOT_ON_TRAY`: kiện đã rời khay chưa xếp. */
  LOAD_PLAN_PACKAGE_NOT_ON_TRAY:
    "Có kiện không còn ở khay chưa xếp (vừa được xếp hoặc bị gỡ khỏi kế hoạch). Đã tải lại kế hoạch — chọn lại các kiện rồi thử lại.",
  VALIDATION_FAILED: "Dữ liệu gửi lên chưa hợp lệ.",
  NETWORK_ERROR: "Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.",
  // D58 §2.H: hàng giao lại kèm đợt sau phải lên một xe đang chở đợt đó (khi xác nhận kế hoạch); câu có mã lô ở
  // `LOAD_PLAN_REDELIVERY_NOT_TOGETHER`
  DELIVERY_FAILURE_REDELIVERY_NOT_TOGETHER:
    "Có lô chở hàng giao lại cùng đợt sau chưa nằm trên xe nào của kế hoạch đang chở đợt đó: xếp lại (thêm đợt vào kế hoạch nếu chưa có).",
} as const;

/** D58 §2.H: BE nêu mã lô chở hàng giao lại ở `fieldErrors[{field: "shipmentCode"}]`. */
export const LOAD_PLAN_REDELIVERY_NOT_TOGETHER = (shipmentCode: string) =>
  `Lô ${shipmentCode} chở hàng giao lại cùng đợt sau: xếp lô này lên một xe của kế hoạch đang chở đợt đó (thêm đợt vào kế hoạch nếu chưa có).`;

/**
 * Lô phải đi cùng xe (D58 §2.H, BE `ridesWithShipmentIds`): hàng giao lại kèm đợt sau ↔ các lô của đợt đó. Đợt được trải
 * nhiều xe; chỉ lô chở hàng giao lại bị buộc lên một xe đang chở đợt.
 */
export const LOAD_PLAN_RIDE_LABELS = {
  ridesWith: (codes: string) => `Đi cùng ${codes}`,
  autoSelected: "Chọn lô này sẽ chọn luôn các lô phải đi cùng.",
  missingTitle: "Lô phải đi cùng chưa được chọn",
  missing: (code: string, codes: string) =>
    `Lô ${code} phải đi cùng ${codes}: chọn thêm, nếu không xác nhận kế hoạch sẽ bị từ chối.`,
  notInPlan: (code: string) =>
    `Lô ${code} có hàng giao lại kèm đợt sau nhưng lô đi cùng chưa có trong kế hoạch: hàng giao lại phải đi cùng đợt của nó — thêm lô còn thiếu vào kế hoạch.`,
  apart: (code: string, codes: string) =>
    `Lô ${code} phải lên một xe đang chở ${codes}: hiện chưa nằm chung xe nào — xếp lại trước khi xác nhận.`,
  warningsTitle: "Hàng giao lại chưa đi cùng đợt",
} as const;

/** Câu LP-4 nêu MỌI đơn vi phạm BE báo ở `fieldErrors[].orderNumber`. */
export const LOAD_PLAN_PARTIAL_SHIPMENT_ORDER = (orders: readonly string[]) =>
  `${orders.length > 1 ? "Các đơn" : "Đơn"} ${orders.join(", ")} không cho giao một phần mà kế hoạch để lại một phần kiện của ${orders.length > 1 ? "từng đơn" : "đơn"}: xếp đủ hoặc nhờ Sales cho phép giao một phần.`;

/** Lỗi nhập ở form lập kế hoạch / lý do (zod). */
export const LOAD_PLAN_FIELD_MESSAGES = {
  warehouseRequired: "Chọn kho.",
  shipmentsRequired: "Chọn ít nhất một lô giao.",
  shipmentsTooMany: `Tối đa ${LOAD_PLAN_LIMITS.shipmentsMax} lô giao.`,
  vehicleTypesRequired: "Chọn ít nhất một loại xe.",
  vehicleTypesTooMany: `Tối đa ${LOAD_PLAN_LIMITS.vehicleTypesMax} loại xe.`,
  reasonRequired: "Nhập lý do.",
  controlledReasonCodeRequired: "Chọn lý do huỷ.",
  controlledNoteRequired: "Nhập ghi chú cho lý do huỷ.",
  reasonTooLong: `Lý do tối đa ${LOAD_PLAN_LIMITS.reasonMax} ký tự.`,
  noteTooLong: `Ghi chú tối đa ${LOAD_PLAN_LIMITS.noteMax} ký tự.`,
  packagesTooMany: `Tối đa ${LOAD_PLAN_LIMITS.addPackagesMax} kiện mỗi lần.`,
} as const;
