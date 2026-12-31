/**
 * Ngưỡng số dùng ≥2 chỗ. Mỗi giá trị cite nguồn (docs hoặc ràng buộc BE).
 */

/**
 * Dropdown năm của `DatePicker`: số năm trước / sau năm hiện tại. Chỉ là phạm vi điều hướng của UI
 * (hạn dùng, ngày giao…), không phải ràng buộc BE — `min` / `max` của từng ô vẫn chặn riêng.
 */
export const DATE_PICKER_YEAR_SPAN = { back: 10, ahead: 10 } as const;

/**
 * Công cụ lọc của `ListToolbar` (WF4 UX S01-4): ít lựa chọn thì hiện sẵn, nhiều mới cần ô tìm.
 * `statusInlineMax`: từ 2 đến ngần này trạng thái → nút chọn nhanh hiện sẵn trên thanh (không phải bấm biểu tượng phễu rồi tìm).
 * `listSearchMin`: danh sách chọn (trạng thái / trường tìm / cột) chỉ có ô "Tìm…" khi nhiều hơn ngần này mục (≤ 10 mục nhìn một lượt là thấy).
 */
export const LIST_TOOLBAR_LIMITS = { statusInlineMax: 4, listSearchMin: 10 } as const;

/**
 * Ô ngày / ngày giờ gõ được (`DatePicker`, `DateTimePicker`): `minYear` / `maxYear` là biên mặc định của bộ đọc ngày gõ tay
 * (ô tự thu hẹp về khoảng năm của lịch, xem `DATE_PICKER_YEAR_SPAN`; năm "26" gõ thiếu không thành năm 0026);
 * `fallbackTime` là giờ điền sẵn khi chọn một ngày trên lịch mà ô giờ còn trống.
 */
export const DATE_INPUT = { minYear: 1900, maxYear: 2999, fallbackTime: "08:00" } as const;

/**
 * Thời gian toast nằm lại (ms): lỗi / cảnh báo lâu hơn để người đọc chậm kịp đọc. Toast có nút việc kế tiếp
 * (`ToastOptions.action`) dùng `attention` (8 giây — đủ đọc và với tay bấm; dừng đếm khi rê chuột hoặc có focus trong toast).
 */
export const TOAST_DURATION_MS = { default: 4000, attention: 8000 } as const;

export const ORDER_LIMITS = {
  /** BE `AdminCancelOrderRequest.note` @Size(max = 1000); bắt buộc khi reasonCode = OTHER. */
  cancelNoteMax: 1000,
  /** BE `AdminCancelOrderRequest.retainedPercent` 0..100 — phần tiền giữ lại khi huỷ. */
  retainedPercentMin: 0,
  retainedPercentMax: 100,
  /** BE `CreditDecisionRequest.note` / `CreditRefusalRequest.note` @NotBlank @Size(max = 1000). */
  creditNoteMax: 1000,
  /** BE `CreditRefusalRequest.depositPercent` — 0 < x < 100 (biên mở). */
  depositPercentMin: 0,
  depositPercentMax: 100,
  /**
   * `step` của ô nhập %: BE nhận BigDecimal (không ép số nguyên, không giới hạn scale) và zod
   * cũng chấp nhận số thập phân → "any" để validation gốc của trình duyệt không chặn 30.5%.
   */
  percentInputStep: "any",
  /** BE `CancellationFeeRequest.reason` @NotBlank @Size(max = 500). */
  cancelFeeReasonMax: 500,
  /** BE `CancellationFeeRequest.detail` @NotBlank @Size(max = 2000). */
  cancelFeeDetailMax: 2000,
  /** `HoldOrderRequest.note` @Size(max = 1000) — BE PR #133. */
  holdNoteMax: 1000,
  /** `ResolveHoldRequest.note` @NotBlank @Size(max = 1000). */
  resolveNoteMax: 1000,
  /** `DeliveryFailureRequest.note` @Size(max = 500). */
  deliveryFailureNoteMax: 500,
  /** `CloseRemainderRequest.note` @Size(max = 1000). */
  remainderClosureNoteMax: 1000,
  /** `PartialShipmentRequest.note` @Size(max = 500) — BE PR #150. */
  partialShipmentNoteMax: 500,
  /** `CancellationFeeRequest.reason` @Size(max = 500) — `CloseRemainderRequest.agreedFee` (BE PR #150). */
  feeReasonMax: 500,
  /** `CancellationFeeRequest.detail` @Size(max = 2000). */
  feeDetailMax: 2000,
  /** `ApproveCancellationRequest.note` / `RejectCancellationRequest.note` @Size(max = 1000) — docs 17 §4.8 bước 28. */
  cancellationDecisionNoteMax: 1000,
  /** `WindowChangeRequest.note` @NotBlank @Size(max = 1000) — docs 17 BR-28. */
  windowChangeNoteMax: 1000,
} as const;

/**
 * Tệp bằng chứng khách đồng ý khi dời cửa sổ giao (docs 17 BR-28; BE `FileCategory.DOCUMENT`, kiểm lại ở `StagedUploads`):
 * PDF, Word, Excel hoặc ảnh JPEG / PNG chụp văn bản, tối đa 25 MB. FE chỉ chặn sớm — BE là bên quyết (415 / 413).
 */
export const WINDOW_EVIDENCE_FILE = {
  maxBytes: 25 * 1024 * 1024,
  contentTypes: [
    "application/pdf",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "image/jpeg",
    "image/png",
  ],
  /** Giá trị `accept` của ô chọn tệp. */
  accept: ".pdf,.docx,.xlsx,.jpg,.jpeg,.png",
} as const;

/** Thùng có LPN trên phiếu nhận (SCRUM-473) — đúng ràng buộc request BE. */
export const RECEIPT_CARTON_LIMITS = {
  /** `ReceiptLinesRequest.Line.packages` @Size(max = 500). */
  cartonsPerLineMax: 500,
  /** `StockPackageLabels`: tối đa 500 nhãn mỗi lần in (`STOCK_PACKAGE_LABELS_TOO_MANY`). */
  labelsMax: 500,
  /** `ReceiptLinesRequest.Package.lpn` / `QcDecisionRequest.Part.packages[]` @Size(max = 30). */
  lpnMax: 30,
  /** `ReceiptLinesRequest.Line.unitOfMeasure` @Size(max = 16). */
  unitCodeMax: 16,
  /** Bảng thùng trong form kiểm đếm cuộn nội bộ khi nhiều hơn số này (data-table-mode-a §5). */
  scrollAfter: 10,
} as const;

/**
 * Lập phiếu nhập theo Đơn sản xuất + kiểm đếm (docs 03 §3 Input, SCRUM-566) — đúng ràng buộc request BE
 * `CreateProductionGoodsReceiptRequest` / `ReceiptLinesRequest`.
 */
export const PRODUCTION_RECEIPT_LIMITS = {
  /** `deliveryNote` @Size(max = 100). */
  deliveryNoteMax: 100,
  /** `note` @Size(max = 2000). */
  noteMax: 2000,
  /** `lines` @Size(max = 200) — docs 03 §3: 1–200 dòng. */
  linesMax: 200,
} as const;

/** Giới hạn task xuất kho — đúng ràng buộc request BE FulfillmentController. */
export const FULFILLMENT_LIMITS = {
  /** `ReverificationRequest.resolutionNote` @NotBlank @Size(max = 1000). */
  resolutionNoteMax: 1000,
  /** Số ký tự đầu của checksum SHA-256 (64 hex) hiện trong bảng — đủ để đối chiếu bằng mắt. */
  checksumPreviewLength: 12,
  /** Số ký tự CUỐI của UUID hiện khi BE không trả mã đọc được (task, đơn, người được gán). */
  shortIdLength: 8,
} as const;

/** Dòng lấy hàng — đúng ràng buộc BE (SCRUM-267/275, PR #147). */
export const PICK_LINE_LIMITS = {
  /** `ConfirmPickRequest.locationCode`, `ShortPickRequest.locationCode`, `PutBackRequest.locationCode` @Size(max = 64). */
  codeMax: 64,
  /** `ConfirmPickRequest.lpn`, `PutBackRequest.lpn` @Size(max = 30). */
  lpnMax: 30,
  /** Một trang dòng lấy hàng — `Pages.MAX_PAGE_SIZE` (task dài hơn thì tải tiếp trang sau). */
  pageSize: 200,
  /** Ô tìm của hàng đợi trả về kệ lọc ở client — debounce 300ms (api-conventions §9). */
  searchDebounceMs: 300,
} as const;

/** Ô tìm của hai danh sách Lấy hàng / Kiểm thùng gọi BE `search` nên debounce 300ms (api-conventions §9). */
export const STATION_LIST_LIMITS = {
  searchDebounceMs: 300,
} as const;

/**
 * Giới hạn trạm kiểm thùng — đúng ràng buộc request BE (4C-6): `CartonScanRequest.lpn` @NotBlank @Size(max = 30),
 * `CartonSelectionRequest.lpns` @Size(max = 500), `CartonRemovalRequest.note` / `PackingCompletionRequest.note`
 * @Size(max = 500).
 */
export const CARTON_CHECK_LIMITS = {
  /** `CartonScanRequest.lpn`; `{lpn}` của `label-reprint` / `removal` cùng giới hạn. */
  lpnMax: 30,
  /** BE `ScanPreviews.MAX_CODE_LENGTH` — mã "Thử quét" (LPN hoặc mã nhãn `…-C<n>-V<v>`) 1–64 ký tự. */
  scanCodeMax: 64,
  /** `CartonSelectionRequest.lpns` — số thùng tối đa mỗi lần dán / in nhãn. */
  selectionMax: 500,
  /** Ghi chú loại thùng và ghi chú giao một phần (bắt buộc khi giao một phần). */
  noteMax: 500,
  /** Thời gian giữ màu phản hồi sau mỗi lần quét đúng. */
  scanFeedbackMs: 1500,
} as const;

/** Giới hạn thương hiệu — BE `CreateBrandRequest` / `UpdateBrandRequest`. */
export const TAXONOMY_LIMITS = {
  /** `name` @Size(max = 255). */
  nameMax: 255,
  /**
   * Ô chọn thương hiệu tải hết các trang 200 dòng (`Pages.MAX_PAGE_SIZE`) thay vì
   * cắt ở trang đầu; chặn trên 25 trang (5000 bản ghi) để không lặp vô hạn nếu BE trả sai `hasNext`.
   */
  maxLookupPages: 25,
} as const;

/** Ô quét mã vạch dùng chung (`use-scan-tone`). */
export const SCAN_LIMITS = {
  /** Chờ trình duyệt mở AudioContext tối đa — quá thì bỏ tiếng báo đang chờ. */
  audioResumeTimeoutMs: 1000,
} as const;

/**
 * Xếp xe & bàn giao — độ dài tối đa theo BE `LoadScanRequest` / `OpenLoadRequest` / `HandoverRequest`
 * / `CancelLoadRequest` / `DeliveryOutcomeRequest` (PR #137).
 */
export const SHIPPING_LIMITS = {
  scanCodeMax: 48,
  /** "Thử quét" (BE `scan-preview`): 400 khi trống hoặc quá 64 ký tự. */
  scanPreviewCodeMax: 64,
  /** "Gỡ lô khỏi xe" (BE `ShipmentRemovalRequest.shipmentIds`): tối đa 50 lô một lần. */
  removalMaxShipments: 50,
  carrierRepresentativeMax: 120,
  signatureRefMax: 255,
  noteMax: 500,
  cancelReasonMax: 500,
  /** Phân xe (hợp đồng P2): ghi chú ≤ 500; bỏ phân xe: lý do bắt buộc ≤ 500 (docs 09 BR-49). */
  assignmentNoteMax: 500,
  unassignReasonMax: 500,
  /** Nhập thay mốc hành trình (hợp đồng P4, GT-16): lý do bắt buộc ≤ 500. */
  journeyNoteMax: 500,
  /** Chuỗi giờ hẹn lấy hàng từ ô `datetime-local` (`yyyy-MM-ddTHH:mm`). */
  pickupAtMax: 32,
  /** Giờ của nút chọn nhanh "Hôm nay / Ngày mai" ở giờ hẹn lấy hàng (giờ bắt đầu ca kho). */
  quickPickupTime: "08:30",
  /** Thời gian giữ màu phản hồi sau mỗi lần quét. */
  scanFeedbackMs: 1500,
  /** Chuyến đang xếp hàng (LOADING): tự tải lại để thấy kiện quét từ máy khác. */
  loadPollMs: 15_000,
  /** Số mã kiện chưa quét liệt kê dưới nút bàn giao (còn lại ghi "và N kiện khác"). */
  unscannedListed: 5,
} as const;

/**
 * Hiệu lực mặc định của báo giá mới: hôm nay + 30 ngày, Sale sửa được (owner Tú chốt 2026-11-26, UX-Q2). Docs 14 chỉ nêu
 * "ngày hết hiệu lực ở tương lai"; số ngày này được ghi vào docs ở PR https://github.com/KLTN-FA26/docs/pull/55.
 */
export const QUOTE_DEFAULT_VALIDITY_DAYS = 30;

/**
 * Bậc giá theo thùng — chung cho bảng giá riêng của khách (BE `CustomerPriceRequest`) và giá chuẩn theo quy cách (BE
 * `StandardPriceRequest`, cùng `PriceTiers`): `@NotEmpty @Size(max = 20) tiers`, `Tier.@Min(1) int minQuantity`,
 * `@Size(max = 500) note`, `SellingPrice` (VND số nguyên dương, tối đa 16 chữ số phần nguyên).
 */
export const PRICE_TIER_LIMITS = {
  tiersMax: 20,
  minQuantityMin: 1,
  // `minQuantity` là `int` Java — quá int32 thì Jackson không bind được (400 chung)
  intMax: 2_147_483_647,
  noteMax: 500,
  priceIntegerDigitsMax: 16,
} as const;

/** Duyệt giá báo giá — BE `QuoteRequests.PriceApproval.note` / `PriceRejection.reason` (`@Size(max = 500)`). */
export const QUOTE_PRICE_REVIEW_LIMITS = { noteMax: 500 } as const;

/**
 * Địa chỉ trong sổ địa chỉ của khách (VC-7: địa chỉ giao Sale gõ mới trên báo giá) — độ dài như BE `SaveAddressRequest`
 * (`@Size`: `recipientName` 200, `line1` / `line2` 255, `wardName` / `provinceName` 120; cột `customer.customer_address`).
 */
export const CUSTOMER_ADDRESS_LIMITS = {
  recipientNameMax: 200,
  lineMax: 255,
  divisionNameMax: 120,
} as const;

/**
 * Yêu cầu báo giá đang mở đã chờ bao lâu thì tô (rà UI WF-02 bo-01): từ `warnHours` giờ → cam, từ `longHours` → đỏ.
 * ASSUMPTION: kltn-docs chưa có SLA phản hồi yêu cầu báo giá; 1 ngày / 3 ngày là mốc tạm, chủ dự án chỉnh khi chốt SLA.
 */
export const QUOTE_REQUEST_WAIT_HOURS = { warn: 24, long: 72 } as const;

/**
 * Số dòng tối đa một ô chọn có tìm (`InputCombobox`) hiện cùng lúc — còn nữa thì nhắc "Còn N kết quả — gõ thêm"
 * (luật R1, WF4 UX audit: 8–10 dòng, người dùng thu hẹp bằng cách gõ thay vì cuộn).
 */
export const COMBOBOX_MAX_ROWS = 10;

/**
 * Số khách mỗi trang gợi ý ở ô chọn khách có phân trang của màn Bảng giá khách hàng (`GET /customers?q=&page=`) —
 * `Pages.DEFAULT_PAGE_SIZE` của BE (tối đa 200). Giữ 20 (ô này có nút Trang trước / sau, không cắt còn
 * `COMBOBOX_MAX_ROWS` như các ô không phân trang).
 */
export const CUSTOMER_OPTIONS_PAGE_SIZE = 20;

/**
 * Số gợi ý mỗi lần tìm hồ sơ hàng tồn (`GET /inventory/items?q=`) ở ô chọn SKU — bằng `COMBOBOX_MAX_ROWS`
 * (BE nhận tối đa `Pages.MAX_PAGE_SIZE` 200); gõ thêm để thu hẹp.
 */
export const INVENTORY_ITEM_OPTIONS_PAGE_SIZE = COMBOBOX_MAX_ROWS;

/**
 * Giới hạn danh mục loại xe — `VehicleTypeRequest` / `ck_vehicle_type_*` của BE PR #153. Kích thước
 * trong xe tính bằng mm, tải trọng kg; khe góc (gusset) chừa ở mỗi góc trên trần (docs 09 BR-10).
 */
export const VEHICLE_TYPE_LIMITS = {
  codeMin: 2,
  codeMax: 32,
  nameMax: 120,
  /** `innerLengthMm` / `innerWidthMm` / `innerHeightMm` @Min(1) @Max(30000). */
  dimensionMaxMm: 30000,
  /** `gussetMm` @Min(0) @Max(1000). */
  gussetMaxMm: 1000,
  /** `doorWidthMm` / `doorHeightMm` @Min(1) @Max(30000): cùng trần với kích thước trong. */
  doorMaxMm: 30000,
  /** `maxPayloadKg` @DecimalMax("100000") (> 0), tối đa 3 số lẻ. */
  payloadMaxKg: 100000,
  payloadFractionDigits: 3,
  /** `availableCount` @Min(0) @Max(10000). */
  availableCountMax: 10000,
  /** `rentalPrice` @Digits(integer = 15, fraction = 4): giá thuê tham khảo (VND). */
  rentalPriceIntegerDigits: 15,
  rentalPriceFractionDigits: 4,
  /** mm → m, và mm³ → m³ (giá trị = mm³ / 1e9). */
  mmPerMetre: 1000,
  cubicMmPerCubicMetre: 1_000_000_000,
} as const;

/** Giới hạn của BE `VehicleRequest` / `ck_vehicle_plate_key` (docs 09 BR-48, XR-1). */
export const VEHICLE_LIMITS = {
  /** Biển số như ghi trên xe: 4–20 ký tự chữ, số, dấu cách, chấm, gạch ngang. */
  plateMin: 4,
  plateMax: 20,
  /** Phần chữ và số của biển số (khoá chống trùng): 5–12 ký tự. */
  plateKeyMin: 5,
  plateKeyMax: 12,
  /** Ghi chú, lý do chuyển kho. */
  textMax: 500,
} as const;

/** Giới hạn của BE `DriverRequest` / `DriverStatusRequest` / `DriverTransferRequest` (hồ sơ tài xế, docs 09 §3). */
export const DRIVER_LIMITS = {
  /** Điện thoại: 8–15 chữ số, cho phép "+" đầu; cột 32 ký tự. */
  phoneDigitsMin: 8,
  phoneDigitsMax: 15,
  phoneMax: 32,
  /** Ghi chú, lý do Ngưng, lý do chuyển kho. */
  textMax: 500,
} as const;

/**
 * Xếp hàng lên xe (SCRUM-287/391/392, design v2 §1) — số lấy nguyên từ solver và viewer gốc
 * (`nesting-standalone`: `solver_3d_kit.py`, `manual-packing.ts`, `steps.ts`, `nesting-3d-viewer.tsx`).
 */
export const LOAD_ESTIMATE_LIMITS = {
  /** `LoadEstimateRequest.vehicleTypeIds` @Size(max = 20) — BE PR #160. */
  vehicleTypesMax: 20,
  /** Một trang tối đa của BE (`Pages.MAX_PAGE_SIZE`): đủ để chọn loại xe đang dùng mà không phân trang. */
  vehicleTypesPageSize: 200,
} as const;

export const LOAD_PLANNING_LIMITS = {
  /** BR-10 (docs 09-shipping §6): kiện phải được đỡ ≥ 98% mặt đáy — khớp solver `_support`, design §1 "Rules". */
  minSupportRatio: 0.98,
  /** Dung sai hình học (mm) cho "chạm/chồng nhau" — cùng cỡ `_EPS` của solver. */
  geometryEpsilonMm: 0.5,
  /** Dung sai (mm) khi gộp các kiện cùng mặt hàng thành một khối xếp (`steps.ts` TOL). */
  blockAdjacencyToleranceMm: 3,
  /** Khoảng trống nhỏ hơn mức này (mm) không chứa nổi thùng nào nên bỏ (`computeEmptySpaces`). */
  minEmptySpaceMm: 50,
  /** Van an toàn: tối đa số khoảng trống giữ lại khi tính vùng trống (`MAX_SPACES`). */
  emptySpacesMax: 1500,
  /** Tối đa số ô gợi ý chỗ đặt hiển thị cùng lúc (hàng trăm mesh làm chậm khung 3D). */
  landingGhostsMax: 300,
  /** Viewer chỉ dựng tối đa chừng này kiện (gốc: `slice(0, 600)`); quá mức thì hiện cảnh báo. */
  renderBoxesMax: 600,
  /** Hiệu suất thể tích dưới mức này bị tô cảnh báo (viewer gốc dùng 50%). */
  lowUtilizationRatio: 0.5,
  /** Chiều cao khung 3D (px) — skeleton khi tải dùng cùng giá trị để bố cục không nhảy (gốc: 360). */
  viewerHeightPx: 360,
  /** Chiều cao khung 3D của trình soạn xếp tay (px; gốc `canvasHeight` = 560, thu lại để vừa cạnh khay). */
  editorViewerHeightPx: 520,
  /** Chiều cao khung 3D theo màn hình: lấy phần còn lại dưới đầu trang và thanh công cụ, không thấp hơn 320 và không cao hơn 760. */
  editorViewerHeightCss: "clamp(320px, calc(100dvh - 330px), 760px)",
  /** Bước nhích tay (mm) — `NUDGE_STEP` của `manual-packing-editor.tsx`; nhích dừng sát vật cản nếu gần hơn. */
  nudgeStepMm: 50,
  /** Các mức bước nhích chọn được (mm); ngoài ra còn "sát cạnh" = nhích tới khi chạm vật cản. */
  nudgeStepsMm: [10, 50, 100, 500],
  /** Các lần nhích liên tiếp cùng một lựa chọn trong khoảng này (ms) gộp thành MỘT bước hoàn tác. */
  nudgeCoalesceMs: 1000,
  /** Giữ nút nhích: sau chừng này ms bắt đầu lặp, mỗi lần cách nhau `nudgeRepeatMs`. */
  nudgeRepeatDelayMs: 400,
  nudgeRepeatMs: 80,
  /** Số bước hoàn tác giữ lại (gốc 20; trạng thái chia sẻ mảng kiện nên giữ nhiều cũng nhẹ). */
  editorHistoryMax: 50,
  /** Lớp phủ "xem chỗ trống" chỉ vẽ chừng này khoảng trống lớn nhất (gốc `slice(0, 40)`). */
  emptySpacesShownMax: 40,
  /** Số bước xếp chụp ảnh liền một nhịp trên trang in trước khi nhường luồng để thanh tiến độ cập nhật. */
  captureChunkSteps: 6,
} as const;

/**
 * Kế hoạch xếp xe — giới hạn của `CreateLoadPlanRequest` / `LoadPlanInputsRequest` / `LoadPlanReasonRequest` /
 * `VehicleRecalculationRequest` (BE PR #161) và ngưỡng cờ so với ước lượng.
 */
export const LOAD_PLAN_LIMITS = {
  /** `shipmentIds` @Size(max = 200). */
  shipmentsMax: 200,
  /** `vehicleTypeIds` @Size(max = 50). */
  vehicleTypesMax: 50,
  /** `reason` @NotBlank @Size(max = 500) khi mở lại / huỷ. */
  reasonMax: 500,
  /** `note` @Size(max = 500). */
  noteMax: 500,
  /** `addPackageIds` @Size(max = 500). */
  addPackagesMax: 500,
  /** Cờ VOLUME_ABOVE / WEIGHT_ABOVE / MORE_PARCELS: vượt ước lượng quá 10% (BE `LoadPlanEstimateComparison`). */
  estimateTolerancePct: 10,
  /** Số loại xe tải về một lần cho ô chọn loại xe (danh mục tối đa vài chục). */
  vehicleTypePickerSize: 100,
  /** Từ ngần này lô ứng viên trở lên, màn lập kế hoạch mới hiện ô tìm lô (ít hơn thì cả bảng nằm gọn trên màn). */
  shipmentSearchFrom: 5,
  /** `LoadPlacementsRequest.vehicles` @Size(max = 100). */
  placementVehiclesMax: 100,
  /** `LoadPlacementsRequest.Vehicle.boxes` và `tray` @Size(max = 2000). */
  placementBoxesMax: 2000,
} as const;

/**
 * Bảng sức chứa kho (docs 06 §4.6, open-questions C43): hệ số sử dụng của kho nhận giá trị trong (0%, 100%], mặc
 * định 100%. BE `UpdateWarehouseRequest.utilizationFactor` lưu dạng (0, 1] tối đa 4 số lẻ → phần trăm tối đa 2 số lẻ.
 */
export const WAREHOUSE_CAPACITY_LIMITS = {
  factorPercentMax: 100,
  factorPercentDecimals: 2,
  /** Sức chứa / chiếm theo m³ — BE làm tròn 3 số lẻ (`CapacityBoard.SCALE`). */
  volumeDecimals: 3,
  /** Phần trăm BE trả 0–100, 2 số lẻ; hiện 1 số lẻ cho gọn. */
  percentDecimals: 1,
  /** Từ ngưỡng này thanh % đang chiếm chuyển sang cảnh báo (cam) — chỉ là tín hiệu hiển thị, không phải BR. */
  warnPercent: 85,
} as const;

/**
 * Giới hạn bản đồ kho — BE `RegisterWarehouseRequest`, `ShelfRequests`, `BinGrid` (docs 06 §3, §6).
 * Số đo tính bằng mét (`MapUnit.M`), tối đa 3 số lẻ (`@Digits(integer = 7, fraction = 3)`).
 */
export const WAREHOUSE_MAP_LIMITS = {
  /** BR-10: prefix 1–10 ký tự A–Z0–9. */
  prefixMax: 10,
  nameMax: 200,
  addressMax: 500,
  zoneNameMax: 100,
  /** BR-10: mã kệ / bin / khu vực ≤ 20 ký tự. */
  codeMax: 20,
  descriptionMax: 1000,
  /** `@Digits(integer = 7)` — phần nguyên tối đa 7 chữ số. */
  measureMax: 9_999_999,
  measureFractionDigits: 3,
  /** BR-15: tối đa 20 tầng mỗi kệ, 200 bin mỗi tầng. */
  levelsPerShelfMax: 20,
  binsPerLevelMax: 200,
  /** `AddLevel.levelIndex` @Min(1) @Max(99). */
  levelIndexMax: 99,
  /** BR-14: ROW_LETTER_COLUMN dùng chữ A–Z cho hàng → tối đa 26 hàng. */
  letterRowsMax: 26,
  /** BR-09: góc xoay chỉ 0 / 90 / 180 / 270. */
  rotations: [0, 90, 180, 270],
  /** Gợi ý mặc định khi thêm kệ — chiều cao một tầng (m), dùng cho cao độ tầng kế tiếp. */
  defaultLevelHeight: 1.5,
  /** Bước lưới vẽ 2D (m): vạch mảnh mỗi 1 m, vạch đậm mỗi 5 m. */
  gridMinor: 1,
  gridMajor: 5,
  /** BR-17 (docs 06 §4.3): tối đa 2.000 nhãn vị trí mỗi lần in; danh sách mã gửi 1–2.000 mã. */
  labelsPerPrintMax: 2000,
  /** BE `LocationLabelRequest.locationCodes` — mỗi mã `[A-Za-z0-9-]{1,64}`. */
  labelCodeMax: 64,
  /** Câu lỗi nêu tối đa chừng này mã / thùng, còn lại chỉ đếm (như BE `LISTED_CODES`; BR-04 BE trả ≤ 50 thùng). */
  listedInMessage: 10,
  /** Chiều cao tường vẽ 3D (m) — chỉ trực quan, BE không lưu chiều cao tường. */
  wallHeight3d: 3,
  /** Chế độ sửa: kéo / vẽ bám lưới 0,5 m; phím mũi tên dời 0,1 m (Shift: 1 m) — chỉnh tinh ở bảng thông số. */
  snapStep: 0.5,
  nudgeStep: 0.1,
  nudgeStepLarge: 1,
  /** Kéo ngắn hơn cạnh này (m) coi như bấm nhầm, không tạo hình. */
  minDrawSize: 0.5,
  /** Gợi ý mặc định cho kệ vừa vẽ — 2 tầng, mỗi tầng 1 hàng × 2 cột bin (như kệ demo BE). */
  defaultLevelCount: 2,
  defaultBinRows: 1,
  defaultBinColumns: 2,
  /** Zoom bản đồ 2D: 1 = vừa khung; nút / phím +− nhân `zoomStep`; lăn chuột zoom mượt theo con trỏ. */
  zoomMin: 1,
  zoomMax: 6,
  zoomStep: 1.25,
  /** Chuột dịch quá số px này thì là kéo bản đồ, không phải bấm chọn. */
  panThreshold: 4,
  /** Số bước hoàn tác (Ctrl+Z) giữ trong chế độ sửa — đủ cho một phiên vẽ, không phình bộ nhớ. */
  historyLimit: 100,
  /** Số dòng tồn đọc để biết một khu vực còn hàng (lọc theo tiền tố mã, so khớp đúng mã ở client). */
  stockProbeSize: 20,
  /** Số dòng tồn đọc cho một kệ khi xem hàng trên kệ ở 3D. */
  shelfStockSize: 100,
  /** Thùng (LPN) đọc cho MỘT bin khi xem kệ ở 3D — đủ phủ số thùng vẽ được trong một bin. */
  binCartonSize: 100,
  /** Số kiện vẽ trong khoang hàng ở trang chi tiết vị trí — còn lại gom thành "+N thùng" (bảng bên dưới có đủ). */
  bayCartonsShown: 12,
  /** Tồn cả kho cho toàn cảnh 3D: đọc theo trang cỡ này, dừng ở trần dòng — kho lớn hơn thì báo một phần. */
  warehouseStockPageSize: 200,
  warehouseStockMaxRows: 2000,
} as const;

/**
 * Kích thước vẽ cảnh 3D bản đồ kho (m) — kệ dạng khối: khung cột + khối bin trong suốt; BE không
 * lưu các số này (BR-05: bản đồ chỉ trực quan).
 */
export const WAREHOUSE_MAP_3D = {
  /** Cột khung (upright) và thanh giằng chéo. */
  post: 0.08,
  brace: 0.025,
  /** Khoảng cao giữa hai mối giằng chéo trên một khung. */
  braceStep: 1.1,
  /**
   * Khối bin trong suốt lùi vào mỗi phía so với mặt bằng bin — tách hai bin cạnh nhau và khỏi cột. Nhỏ hơn khe BE
   * chừa tới vách ô khi xếp thử (`stockflow.inventory.bin-packing.clearance-mm`, 10 mm) để thùng không lòi khỏi khối.
   */
  binInset: 0.008,
  /** Tầng sát sàn nhấc khỏi mặt đất (kệ hở chân) — chỉ để nhìn. */
  floorClearance: 0.12,
  /** Khoảng trống tối thiểu giữa nắp khối bin tầng dưới và đáy tầng trên — giới hạn độ nhấc của tầng sát sàn. */
  levelGap: 0.04,
  /** Viền khối bin: tiết diện thanh (m) — đủ dày để thấy ranh hai bin cạnh nhau. */
  binEdge: 0.014,
  /** Mặt lấy hàng / không lấy hàng: dải sơn sàn rộng × dày, khác màu (docs 06 BR-08). */
  pickFaceStrip: 0.18,
  pickFaceHeight: 0.012,
  /** Tấm đáy đục dưới mỗi tầng kệ (dày, m) — kệ trong suốt nhưng thấy rõ mặt đặt hàng. */
  deckThickness: 0.03,
  /** Tường cắt thấp để nhìn được vào trong kho. */
  wallCutaway: 1.1,
  wallThickness: 0.2,
  /** Vạch sơn khu vực trên sàn. */
  tape: 0.1,
  /** Độ phân giải bóng đổ — đủ mịn cho kho vài chục mét, không quá nặng. */
  shadowMap: 2048,
  /** Khoảng cách camera khi bay tới kệ / khu vực đang chọn (m). */
  focusMin: 3.5,
  focusMax: 28,
} as const;

/**
 * Đo và kiểm file 3D `.glb` của cấu hình in (module 12). Nguồn: quy ước file 3D → cấu hình in 2D,
 * storefront `docs/superpowers/specs/2026-11-13-design-print-config-files-2d-3d.md` (§5 kiểm file,
 * §6 mặc định, §8 giới hạn nạp). Giá trị giữ nguyên như bản đã review ở storefront.
 */
export const MODEL3D_LIMITS = {
  /** Dung sai hình (mm): lệch mặt nón, mặt không phẳng, góc hình chữ nhật (§5). */
  shapeToleranceMm: 0.5,
  /** Dung sai so với số của nhà sản xuất, và khi so file với mẫu (mm): đúng 1 mm vẫn đạt (§5). */
  comparisonToleranceMm: 1,
  /** Chiều cao ly hợp lệ (mm), ngoài khoảng này coi là sai đơn vị (§5). */
  cupHeightRangeMm: [20, 400],
  /** Chiều cao túi hợp lệ (mm) (§5). */
  bagHeightRangeMm: [20, 600],
  /** Chiều cao hộp hợp lệ (mm): hộp dẹt như hộp pizza vẫn đạt. */
  boxHeightRangeMm: [10, 600],
  /** Nắp hộp nằm lọt giữa các vách nên được nhỏ hơn rộng × sâu của hộp, hoặc nằm thấp hơn mép vách, tới mức này (mm). */
  lidPlayMm: 6,
  /** Nắp là tấm bìa: võng, vát góc hoặc bản lề lệch tới mức này (mm) thì vẫn là một mặt in dùng được. */
  lidShapeToleranceMm: 3,
  /** Object `lid` khi nắp đóng được xoay lệch tới mức này (độ): khung xem mở nắp bằng cách xoay nó quanh trục X. */
  lidTurnToleranceDeg: 1,
  /** Số cạnh tối thiểu quanh thân ly (§5). */
  minBodyEdges: 32,
  /** Số tam giác tối đa của cả model (§5). */
  maxTriangles: 100_000,
  /** Dung lượng file tối đa (byte): 10 MB (§5). */
  maxFileBytes: 10 * 1024 * 1024,
  /** File to hơn mức này (byte, 50 MB) không được đọc tại trình duyệt; từ 10 đến 50 MB vẫn đọc và báo vượt mức (màn hình upload, B3). */
  maxReadBytes: 50 * 1024 * 1024,
  /** Các đỉnh cách nhau chưa tới mức này theo chiều cao (mm) thuộc cùng một vòng. */
  ringToleranceMm: 0.05,
  /** Khe hở trong vòng tam giác hẹp hơn mức này (độ) bị bỏ qua. */
  holeToleranceDeg: 0.5,
  /** Hiệu số bán kính trên - dưới dưới mức này (mm) thì thân ly trải như hình trụ (spec §4.3). */
  cylinderTaperMm: 0.5,
  /** glTF tính bằng mét, engine tính bằng mm. */
  mmPerMetre: 1000,
  /** Một lần tải, và riêng một lần phân tích file, được chạy tối đa chừng này (ms) (§8). */
  loadTimeoutMs: 15_000,
  /** Số URL được giữ byte trong bộ nhớ đệm (§8). */
  keptUrls: 4,
  /** Tải lỗi được nhớ chừng này (ms) để không gọi lại ngay (§8). */
  failureMemoryMs: 60_000,
  /** Lệch tối đa giữa `shape_json` của hình quạt và hình dựng từ model (zod của mẫu). */
  sectorRadiusToleranceMm: 0.1,
  sectorSweepToleranceRad: 0.001,
} as const;

/**
 * Quy tắc file in mặc định (§6). Vành miệng ly đo từ file 3D (`cupModelOf`). Không còn lề an toàn, tràn lề, mép dán
 * (chủ dự án chốt 2026-12-01, kltn-docs 01 §4.10): xưởng tự dựng bản in.
 */
export const PRINT_TEMPLATE_DEFAULTS = {
  minDpi: 300,
  maxFileSizeMb: 50,
  allowedFileFormats: ["image/png", "image/jpeg"],
} as const;

/**
 * Giới hạn của cấu hình in (customization template) mà BE kiểm — nguồn: BE `CustomizationTemplateRequest`
 * / `PrintAreaRequest` / `CustomizationTemplateController` (origin/develop) và, cho file `.glb`, yêu cầu BE
 * B-1 / B-2 (`docs/superpowers/reports/2026-11-13-design-yeu-cau-bo-sung-cho-be.md` của storefront).
 * Màn hình báo lỗi trước khi gửi; BE vẫn kiểm lại.
 */
export const PRINT_CONFIG_LIMITS = {
  /** `name` tối đa 255 ký tự (template và vùng in). */
  nameMaxLength: 255,
  /** `code` của template: 1–50 chữ in hoa, số hoặc dấu gạch; ký tự đầu không là dấu gạch (BE `PrintConfigService`). */
  codePattern: /^[A-Z0-9][A-Z0-9-]{0,49}$/,
  /** `minDpi` 72–2400. */
  minDpiRange: [72, 2400],
  /** `maxFileSizeMb` 1–50. */
  maxFileSizeMbRange: [1, 50],
  /** `allowedFileFormats`: not empty, each one of these (BE `PrintConfigRules`). */
  allowedFileFormats: ["image/png", "image/jpeg", "image/webp"],
  /**
   * Dạng mã chất liệu (BE `ck_print_materials_code`). Mã nào có, cho ly hay túi, là dữ liệu — bảng chất liệu in của BE
   * (chủ sản phẩm chốt 2026-12-20), không viết cứng ở đây.
   */
  materialCode: /^[a-z0-9]+(-[a-z0-9]+)*$/,
  /** Tiền tố tên vật liệu của lưới in trong file `.glb`: `stock:<mã chất liệu>` (kltn-docs 01 §4.10). */
  stockPrefix: "stock:",
  /** `allowedFontCodes` entries are 1–64 characters. */
  fontCodeMaxLength: 64,
  /** Mọi số đo của model tối đa 2000 mm (BE `PrintConfigRules.requirePositive` / `requireNonNegative`). */
  modelFigureMaxMm: 2000,
  /** Đường kính miệng, đáy và chiều cao của ly tối thiểu 10 mm (BE `PrintConfigRules.MIN_CUP_DIAMETER_MM`). */
  cupMinSizeMm: 10,
  /** `meshName` 1–100 ký tự (B-2). */
  meshNameMaxLength: 100,
  /** Đuôi file model (B-1). */
  modelFileExtension: ".glb",
  /** SHA-256 viết thường dạng hex (BE `model3d.fileChecksum`, CHECK `ck_customization_templates_model_file`). */
  checksumPattern: /^[0-9a-f]{64}$/,
} as const;

/**
 * Lưới đánh số vẽ lên phần in của model để xem thử (storefront `grid-texture.ts` của bộ xem thử, gỡ
 * ra khỏi storefront ở `docs/superpowers/patches/2026-11-13-glb-do-kiem.patch`). Cỡ nét và chữ tính
 * bằng mm; canvas vẽ theo tỷ lệ pixel trên mm.
 */
export const MODEL3D_GRID = {
  /** Một vạch mảnh mỗi 10 mm. */
  stepMm: 10,
  /** Một vạch đậm và một số mỗi ô 50 mm. */
  cellMm: 50,
  /** Cạnh dài nhất của canvas lưới (pixel). */
  longEdgePx: 2048,
  lineMinorMm: 0.15,
  lineMajorMm: 0.4,
  lineGuideMm: 0.5,
  lineEdgeMm: 1.4,
  labelMm: 7,
  edgeLabelMm: 4.5,
  labelHaloMm: 1.6,
  /** Bước lấy mẫu của một vạch (mm), để vạch ngang trên tờ ly cong theo cung. */
  sampleMm: 2,
  edgeLabelInsetMm: 4,
} as const;

/**
 * Khung nhìn model 3D có lưới đánh số (cấu hình in). Giá trị chọn cho dễ nhìn, không từ tài liệu nghiệp vụ:
 * góc mở và độ cao camera làm model đủ lớn mà vẫn thấy cả vành ly; khuôn phẳng vẽ nhỏ hơn texture vì chỉ cần đọc.
 */
export const MODEL3D_VIEW = {
  /** Góc mở dọc của camera (độ). */
  fovDeg: 35,
  /** Camera nhìn xuống nhẹ từ độ cao này (độ) để thấy cả miệng ly. */
  elevationDeg: 10,
  /** Mặt nắp / mặt đáy của hộp nhìn từ trên xuống / dưới lên (độ), chừa một chút về phía trước để chữ đứng đúng chiều. */
  levelFaceElevationDeg: 78,
  /** Hộp đang mở: nhìn từ độ cao này (độ) để thấy lòng hộp. */
  openBoxElevationDeg: 35,
  /** Góc mở nắp hộp quanh bản lề (độ). */
  lidOpenDeg: 110,
  /** Chừa thêm quanh model khi lấy khung (1 = vừa khít). */
  framingMargin: 1.15,
  /** Zoom gần nhất / xa nhất, theo khoảng cách lấy khung. */
  minDistanceFactor: 0.4,
  maxDistanceFactor: 3,
  /**
   * Khuôn phẳng (CF-03, chốt 21/12): mọi mặt chung một tỉ lệ mm → px. Mỗi bấm + / − nhân / chia hệ số này; giới hạn
   * thu nhỏ / phóng to so với "Vừa khung"; canvas vẽ lại theo độ phóng (nét ở mọi mức) nhưng cạnh dài không quá giới hạn.
   */
  sheetZoomStep: 1.25,
  sheetZoomMin: 0.25,
  sheetZoomMax: 6,
  sheetMaxCanvasPx: 4096,
  /** Khoảng cách giữa các khuôn (px, = `gap-4`) và phần khung quanh mỗi khuôn (viền 1 px + đệm 16 px mỗi bên). */
  sheetGapPx: 16,
  sheetFramePx: 34,
  /** Chỗ cho chú thích dưới mỗi khuôn (tối đa ~3 dòng chữ nhỏ) khi tính "Vừa khung" theo chiều cao. */
  sheetCaptionPx: 52,
  /** Chờ người dùng gõ xong ô lề/đường nối rồi mới vẽ lại lưới (ms). */
  redrawDelayMs: 300,
  /** Độ nét texture lưới khi nhìn nghiêng (lọc dị hướng): lưới đường mảnh vẫn đọc được ở góc xiên. */
  gridAnisotropy: 8,
  /** Lưới đặt sát thân ly / mặt túi của file: lệch độ sâu (polygon offset) để lưới luôn thắng phép thử độ sâu. */
  gridPolygonOffsetFactor: -1,
  gridPolygonOffsetUnits: -1,
  /** Mặt cắt gần của camera = bán kính khung / hệ số này (không cắt mất model khi zoom sát). */
  nearDivisor: 50,
  /** Mặt cắt xa của camera = khoảng cách lấy khung × hệ số này (đủ xa để model nằm trọn khi zoom ra xa nhất). */
  farFactor: 20,
  /** Tỷ lệ pixel của canvas: tối thiểu / tối đa (màn hình mật độ cao không vẽ quá nặng). */
  pixelRatioMin: 1,
  pixelRatioMax: 2,
  /** Ánh sáng: môi trường (ambient) và hai đèn hướng (chính, phụ) cho model nhìn có khối nhưng không tối mặt nào. */
  ambientIntensity: 1.2,
  keyLight: { intensity: 1.4, position: [3, 5, 4] },
  fillLight: { intensity: 0.5, position: [-3, 2, -4] },
} as const;

/**
 * Bản xem 2D / 3D dựng từ file mô tả thiết kế khách gửi (docs 12 §4.4 bước 13). Khổ trang theo file của storefront
 * (`print-pdf.ts`): `pageMarginMm` = `PAGE_MARGIN_MM`. Còn lại chọn cho đủ nét mà không quá nặng bộ nhớ.
 */
export const DESIGN_ARTWORK = {
  /** Lề trắng quanh đường thân sản phẩm trên trang của file. */
  pageMarginMm: 5,
  /** Tràn lề lớn nhất còn coi là một trang của khách (cách in hiện dùng nhiều nhất 3 mm). */
  maxBleedMm: 15,
  /** Sai số khi so khổ trang với khuôn (làm tròn pt ↔ mm). */
  pageToleranceMm: 0.5,
  /** Độ nét của hình lấy từ file: px trên mỗi mm, và cạnh dài nhất của canvas. */
  maxPxPerMm: 8,
  maxCanvasPx: 4096,
  /** Tên lớp đường khuôn trong file (`GUIDES_LAYER_NAME` của storefront), không phải hình của khách. */
  guidesLayerName: "Đường thân sản phẩm và vùng in (không in)",
  /** Độ dày hai đường khuôn trên bản 2D (px màn hình), như nhau ở mọi độ phóng. */
  sheetLineCssPx: 1.25,
} as const;

/** Màn Thùng hàng (LPN) — search / lọc chữ gọi BE nên debounce (api-conventions §9); cỡ trang ≤ BE `Pages.MAX_PAGE_SIZE`. */
export const CARTON_LIST_LIMITS = {
  searchDebounceMs: 300,
  // Bộ cỡ trang chuẩn Mode A (data-table-mode-a §5)
  pageSizes: [10, 15, 20, 50] as const,
  defaultPageSize: 20,
} as const;

/**
 * Giá đặt xe và tham số vận chuyển (QUYET-DINH VC-11, VC-13; BE #569):
 * - `FREIGHT_NOTE_MAX`: ghi chú đổi tham số ≤ 500 ký tự (VC-13, VC-14).
 * - `FREIGHT_PRICE_MAX_DIGITS`: giá xe đã thoả thuận là số nguyên VND ≤ 13 chữ số (BE `@Digits(integer = 13, fraction = 0)`).
 */
export const FREIGHT_NOTE_MAX = 500;
export const FREIGHT_PRICE_MAX_DIGITS = 13;

/**
 * Chat by deal, option A (owner decision 2026-12-05): the thread's filter row shows one chip per deal while the
 * conversation has fewer than this many deals, and a single "Giao dịch n" dropdown from this many on.
 */
export const CHAT_DEAL_MENU_FROM = 4;

/**
 * Chat workspace (CHAT-HOP-DONG):
 * - `snoozeMinMinutes` / `snoozeMaxDays`: D8 `stockflow.chat.snooze-min` PT5M and `snooze-max` P30D.
 * - `waitingDangerHours`: D12.1 — the waiting badge turns danger after 24 h (or when the row is overdue, BR-09).
 * - `businessOpening`: D8 presets "tomorrow / next Monday at the opening". ASSUMPTION (CHAT-HOP-DONG D8): the BE's
 *   business hours open at 08:00 Vietnam time; the BE re-checks the window, not the hour.
 * - `questionMax` (D4, ≤2000), `answerMax` (§3.3, 1–4000), `escalationReasonMax` (D6, ≤1000).
 */
export const CHAT_WORKSPACE_LIMITS = {
  snoozeMinMinutes: 5,
  snoozeMaxDays: 30,
  waitingDangerHours: 24,
  businessOpening: "08:00",
  questionMax: 2000,
  answerMax: 4000,
  escalationReasonMax: 1000,
  listPageSize: 50,
  /** A customer row opened: its conversations are read page after page of this size (BE `max-page-size`, 100). */
  customerConversationsSize: 100,
  documentLimit: 20,
} as const;

/** Below this window width the chat page folds the app nav away (the shell collapses offcanvas; owner feedback 2026-12-03). */
export const CHAT_ROOMY_SHELL_MIN_WIDTH = 1600;
