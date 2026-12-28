export const STORAGE_KEYS = {
  adminProductsConfig: "stockflow:admin:products:config",
  // v2: có thêm cột "Số thùng" — cấu hình cũ sẽ giấu cột mới
  adminReceiptsConfig: "stockflow:admin:receipts:config:v2",
  /** Màn Nhận hàng trong tab theo kho — chỉ số dòng / trang. */
  adminReceivingConfig: "stockflow:admin:warehouse-map:receiving:config",
  /** Màn Nhận hàng — cột đang hiện (khoá riêng: `usePagedList` ghi cả object vào khoá `…:config`). */
  adminReceivingColumns: "stockflow:admin:warehouse-map:receiving:columns",
  // v2: bảng có cột tồn mới (BE #555) — config cũ chỉ có SKU / ĐVT / mã vạch sẽ giấu hết cột mới
  adminInventoryItemsConfig: "stockflow:admin:inventory-items:config:v2",
  adminVariantsConfig: "stockflow:admin:variants:config",
  adminCustomerSkusConfig: "stockflow:admin:customer-skus:config",
  adminOrdersConfig: "stockflow:admin:orders:config",
  adminCreditHoldsConfig: "stockflow:admin:orders:credit-holds:config",
  adminCreditHoldsColumns: "stockflow:admin:orders:credit-holds:columns",
  adminCancellationRequestsConfig: "stockflow:admin:orders:cancellation-requests:config",
  adminCancellationRequestsColumns: "stockflow:admin:orders:cancellation-requests:columns",
  adminDeliveryFailuresColumns: "stockflow:admin:orders:delivery-failures:columns",
  adminPackingConfig: "stockflow:admin:packing:config",
  adminPickingConfig: "stockflow:admin:picking:config",
  adminCustomersConfig: "stockflow:admin:customers:config",
  adminCustomersColumns: "stockflow:admin:customers:columns",
  adminStandardPricesColumns: "stockflow:admin:standard-prices:columns",
  adminQuotesConfig: "stockflow:admin:quotes:config",
  adminQuotesColumns: "stockflow:admin:quotes:columns",
  adminSampleRequestsConfig: "stockflow:admin:sample-requests:config",
  adminProductionOrdersConfig: "stockflow:admin:production-orders:config",
  // v2 (hai khoá): cột "Xưởng" thay cột nhà in (ADR-0023) — cấu hình cũ sẽ giấu cột mới
  adminProductionOrdersColumns: "stockflow:admin:production-orders:columns:v2",
  adminProductionScheduleConfig: "stockflow:admin:production-schedule:config:v2",
  adminProductionSampleQueueConfig: "stockflow:admin:production-orders:sample-queue:config",
  adminWorkshopsConfig: "stockflow:admin:workshops:config",
  adminWorkshopsColumns: "stockflow:admin:workshops:columns",
  adminPutawayConfig: "stockflow:admin:putaway:config",
  /** Tab "Danh mục hàng" trên chi tiết NCC — số dòng/trang (dùng chung mọi NCC). */
  adminTaxonomyBrandsConfig: "stockflow:admin:taxonomy:brands:config",
  adminShipmentsConfig: "stockflow:admin:shipments:config",
  adminLoadsConfig: "stockflow:admin:loads:config",
  adminVehicleTypesConfig: "stockflow:admin:vehicle-types:config",
  /** Loại xe — cột đang hiện (khoá riêng với `config` của số dòng / trang). */
  adminVehicleTypesColumns: "stockflow:admin:vehicle-types:columns",
  adminVehiclesConfig: "stockflow:admin:vehicles:config",
  /** Xe — cột đang hiện. */
  adminVehiclesColumns: "stockflow:admin:vehicles:columns",
  adminDriversConfig: "stockflow:admin:drivers:config",
  /** Tài xế — cột đang hiện. */
  adminDriversColumns: "stockflow:admin:drivers:columns",
  adminWarehousesConfig: "stockflow:admin:warehouses:config",
  /** Bảng sức chứa kho — cột đang hiện. */
  adminWarehouseCapacityConfig: "stockflow:admin:warehouse-capacity:config",
  /** Danh sách vị trí của kho (tab Kho) — cột đang hiện, số dòng / trang; dùng chung mọi kho. */
  adminWarehouseLocationsConfig: "stockflow:admin:warehouse-map:locations:config",
  /** Thùng hàng (LPN) — cột đang hiện, số dòng / trang. */
  adminInventoryCartonsConfig: "stockflow:admin:inventory:cartons:config",
  adminLoadPlansConfig: "stockflow:admin:load-plans:config",
  /** Truy xuất lô (§E10) — số dòng / trang. */
  adminLotTraceConfig: "stockflow:admin:inventory:lots:config",
  adminLotTraceColumns: "stockflow:admin:inventory:lots:columns",
  /** Báo cáo Xuất–nhập–tồn (§E9) — số dòng / trang. */
  adminStockSummaryConfig: "stockflow:admin:reports:stock-summary:config",
  /** Tổng quan sàn kho (#364) — kho đang chọn khi người dùng được gán nhiều kho. */
  adminWarehouseFloorConfig: "stockflow:admin:warehouse-floor:config",
  /** Hàng chờ duyệt lịch thanh toán của khách — số dòng / trang. */
  adminPaymentSchedulesConfig: "stockflow:admin:payment-schedules:config",
  /** Tiến độ đơn của khách (§E6) — số dòng / trang. */
  adminOrderProgressConfig: "stockflow:admin:order-progress:config",
  /** Nhật ký đổi công tắc ghép đơn (VC-13) — số dòng / trang. */
  adminFreightSettingsConfig: "stockflow:admin:freight-settings:config",
  adminOrderProgressColumns: "stockflow:admin:order-progress:columns",
  /** sessionStorage — `requestId` của lần lập kế hoạch xếp xe (BE trả lại kế hoạch cũ khi gửi lại cùng id). */
  loadPlanRequest: "stockflow:admin:load-plans:create-request",
  /** sessionStorage — `requestId` của lần mở chuyến (BE trả lại chuyến cũ khi gửi lại cùng id). */
  loadOpenRequest: "stockflow:admin:loads:open-request",
  /** Hàng chờ kiểm thùng: số dòng / trang (localStorage, bộ lọc nằm trên URL). */
  adminPackingQueueConfig: "stockflow:admin:packing:queue-config",
  adminPackingQueueColumns: "stockflow:admin:warehouse-map:packing:columns",
  /** sessionStorage — `requestId` của lần hoàn tất kiểm thùng, theo task (BE trả lại shipment cũ khi gửi lại). */
  packingCompletionRequest: (taskId: string) => `stockflow:admin:packing:completion:${taskId}`,
  /**
   * CHAT-HOP-DONG D12.4: bản nháp ô soạn chat theo hội thoại và theo chế độ (trả lời / ghi chú) —
   * `${chatDraft}:${conversationId}`. Cá nhân, chỉ trên máy này, xoá khi gửi.
   */
  chatDraft: "stockflow:admin:chat:draft",
  /** Quote round (cost sheets, cost requests, plate sets, margin report): rows / page and visible columns. */
  adminCostSheetsConfig: "stockflow:admin:cost-sheets:config",
  adminCostSheetsColumns: "stockflow:admin:cost-sheets:columns",
  /** Yêu cầu xin giá (18/12): số dòng / trang. */
  adminPricingRequestsConfig: "stockflow:admin:sales:pricing-requests:config",
  adminPlateSetsConfig: "stockflow:admin:plate-sets:config",
  adminPlateSetsColumns: "stockflow:admin:plate-sets:columns",
  adminMarginReportConfig: "stockflow:admin:reports:margins:config",
} as const;
