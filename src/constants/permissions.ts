/**
 * Mã quyền thật của BE (`<resource>:<ACTION>`), đọc từ `GET /identity/me/permissions`
 * (BE PR #39). Không gắn cứng theo tên vai trò — admin đổi quyền trên màn Phân quyền là
 * có hiệu lực ngay.
 */

/** Màn NCC — resource `procurement-suppliers` (BE SupplierController, PR #36). */
export const SUPPLIER_PERMISSIONS = {
  viewPage: "procurement-suppliers:VIEW_PAGE",
  read: "procurement-suppliers:READ",
  create: "procurement-suppliers:CREATE",
  // Sửa và đổi trạng thái qua PUT có `status`
  update: "procurement-suppliers:UPDATE",
  // Ngừng hợp tác = DELETE
  delete: "procurement-suppliers:DELETE",
  // Xuất dữ liệu hàng loạt — BE coi là quyền nhạy cảm, tách khỏi READ (Action.EXPORT)
  export: "procurement-suppliers:EXPORT",
} as const;

/**
 * Đơn hàng — resource `sales-orders` (BE `OrderResources.ORDERS`).
 * - `release`: release đơn sang kho xuất (`POST /orders/{id}/release`, BR-03 docs 17) — resource riêng
 *   `sales-order-releases` (UPDATE, scope ALL, BE V20261115000200): quản lý kho của kho xuất; BE kiểm thêm kho
 *   người gọi phụ trách (`WarehouseScope`). `sales-orders:APPROVE` đã bị BE xoá khỏi mọi vai trò (tách thành
 *   `sales-order-releases`, `sales-order-holds`, `fulfillment-delivery-outcomes:APPROVE`).
 * - `hold`: giữ đơn (`POST /orders/{id}/hold`) và gỡ giữ (`POST /orders/{id}/hold/resolution`) — resource riêng
 *   `sales-order-holds` (UPDATE, scope ALL; seed: SALES_STAFF + SYSTEM_ADMIN, docs 17 §4.9). Ghi giao thất bại ở cấp
 *   đơn là `FULFILLMENT_DELIVERY_OUTCOME_PERMISSIONS.approve`, không còn ở đây.
 * - `cancel`: huỷ đơn phía admin (`POST /orders/{id}/admin-cancellation`) và đóng phần còn lại của
 *   đơn giao một phần (`POST /orders/{id}/remainder-closure`) — BE tách sang resource
 *   `sales-order-cancellations` (UPDATE, scope ALL; seed: ORDER_COORDINATOR + SALES_STAFF).
 * - `partialShipment`: Sales cho phép / dừng giao một phần của đơn — resource
 *   `sales-order-partial-shipments` (UPDATE, scope ALL; seed: SALES_STAFF + SYSTEM_ADMIN).
 */
export const ORDER_PERMISSIONS = {
  // Mở trang (menu + chặn route) — BE Action.VIEW_PAGE, ADR-0004
  viewPage: "sales-orders:VIEW_PAGE",
  // Đọc dữ liệu (GET /orders, /orders/{id}, /orders/{id}/history) — seed BE: SALES_STAFF,
  // ORDER_COORDINATOR và (BE PR #148, "ACCREAD") ACCOUNTANT
  read: "sales-orders:READ",
  create: "sales-orders:CREATE",
  // Giữ / gỡ giữ — OrderReleaseController (`sales-order-holds:UPDATE`, scope ALL, Sales); mã `sales-orders:APPROVE` BE đã xoá
  hold: "sales-order-holds:UPDATE",
  // Release đơn sang kho xuất — OrderReleaseController (`sales-order-releases:UPDATE`, scope ALL, WM của kho xuất)
  release: "sales-order-releases:UPDATE",
  // Huỷ đơn phía admin + đóng phần còn lại — resource riêng `sales-order-cancellations`
  // (BE V20261013000200): SALES_STAFF + ORDER_COORDINATOR có UPDATE.
  cancel: "sales-order-cancellations:UPDATE",
  // Cho phép / dừng giao một phần của đơn (`PUT /orders/{id}/partial-shipment`, BE PR #150) — resource
  // `sales-order-partial-shipments` (UPDATE, scope ALL; seed: SALES_STAFF + SYSTEM_ADMIN)
  partialShipment: "sales-order-partial-shipments:UPDATE",
  // Đổi địa chỉ giao của đơn tới khi thùng đầu tiên được dán nhãn (`PUT /orders/{id}/shipping-address`, docs 17 §4.7
  // bước 23-24, BR-16; 08 BR-04) — resource riêng `sales-order-addresses` (UPDATE, scope ALL; seed: SALES_STAFF + SYSTEM_ADMIN)
  shippingAddress: "sales-order-addresses:UPDATE",
  // Đóng phần thất lạc của một lô bên vận chuyển báo mất (WF-05 Q-12, BE-17; `POST /orders/{id}/shipments/{shipmentId}/lost-closure`)
  // — resource riêng `sales-lost-shipment-closures` (APPROVE; seed V20261216000050: SALES_STAFF, SYSTEM_ADMIN)
  lostShipmentClosure: "sales-lost-shipment-closures:APPROVE",
} as const;

/**
 * Kho xuất của đơn — resource `sales-order-shipping-warehouses` (BE `ShippingWarehouseController`, docs 17 §4.2 bước 2-3).
 * `read` = xem kho đã chọn, tồn từng kho (`GET /orders/{id}/shipping-warehouse/options`) và tình trạng giữ hàng
 * (`GET /orders/{id}/stock-coverage`); `update` = chọn kho xuất và giữ hàng (`PUT /orders/{id}/shipping-warehouse`) —
 * từ 18/12 thuộc Điều phối SX (thu hồi của Sale, QLKD; đơn có yêu cầu xin giá lấy kho của phương án đã khoá).
 * Seed BE (PermissionMatrixTest): READ của SALES_STAFF, SALES_MANAGER, WAREHOUSE_MANAGER, PRODUCTION_COORDINATOR,
 * SYSTEM_ADMIN; UPDATE PRODUCTION_COORDINATOR + SYSTEM_ADMIN (HOP-DONG-API 18/12 §8.2, §11).
 */
export const ORDER_SHIPPING_WAREHOUSE_PERMISSIONS = {
  read: "sales-order-shipping-warehouses:READ",
  update: "sales-order-shipping-warehouses:UPDATE",
} as const;

/**
 * Lịch giao của đơn — resource `sales-order-delivery-batches` (BE `OrderResources.DELIVERY_BATCHES`, PR #317, WF4 BE-13,
 * seed V20261124000650): `read` cho `GET /orders/{id}/delivery-batches` — ô chọn đợt giao khi release và panel lịch giao.
 * Mọi vai đọc được hợp đồng trước đây (`sales-contracts:READ`) và mọi vai release (`sales-order-releases:UPDATE`, quản lý
 * kho) — quản lý kho đọc lịch giao mà không phải đọc hợp đồng. Người giới hạn theo kho chỉ thấy lịch của đơn xuất từ / release
 * cho kho của mình (BE trả 404 cho đơn ngoài tầm). Dời cửa sổ giao vẫn là `sales-contracts:UPDATE` (bên dưới).
 */
export const ORDER_DELIVERY_BATCH_PERMISSIONS = {
  read: "sales-order-delivery-batches:READ",
} as const;

/**
 * Chat Sale ↔ khách — resource `chat-conversations` (BE StaffChatController, seed V20261124000300: SALES_STAFF,
 * SALES_MANAGER, SYSTEM_ADMIN đủ VIEW_PAGE / READ / CREATE / UPDATE). Giám sát (`chat-supervision`) chỉ quản lý.
 */
export const CHAT_PERMISSIONS = {
  viewPage: "chat-conversations:VIEW_PAGE",
  read: "chat-conversations:READ",
  create: "chat-conversations:CREATE",
  update: "chat-conversations:UPDATE",
  /** Người giám sát chat (16 §2): phân công hội thoại chưa ai nhận, xử lý hội thoại đã chuyển cấp. */
  supervise: "chat-supervision:UPDATE",
  /** Câu trả lời mẫu (S23, S24; seed: SALES_STAFF, SALES_MANAGER, SYSTEM_ADMIN). */
  cannedRead: "chat-canned-responses:READ",
  /** Màn quản lý câu mẫu (BE `CannedResponseController`: VIEW_PAGE, READ, CREATE, UPDATE, DELETE). */
  cannedViewPage: "chat-canned-responses:VIEW_PAGE",
  cannedCreate: "chat-canned-responses:CREATE",
  cannedUpdate: "chat-canned-responses:UPDATE",
  cannedDelete: "chat-canned-responses:DELETE",
  /** Báo cáo theo Sale (`GET /chat/reports/agents`, `ChatReportController`): chỉ người giám sát. */
  superviseRead: "chat-supervision:READ",
} as const;

/**
 * CHAT-HOP-DONG D4, §2.4: internal questions to a named colleague. Granted to SALES_STAFF, SALES_MANAGER, SYSTEM_ADMIN,
 * ACCOUNTANT, WAREHOUSE_MANAGER, PRODUCTION_COORDINATOR; the person asked must hold `update`. A separate object, not a
 * nested key of `CHAT_PERMISSIONS`, so `Object.values(CHAT_PERMISSIONS)` stays a list of codes.
 */
export const CHAT_INTERNAL_REQUEST_PERMISSIONS = {
  viewPage: "chat-internal-requests:VIEW_PAGE",
  read: "chat-internal-requests:READ",
  update: "chat-internal-requests:UPDATE",
} as const;

/**
 * Hợp đồng bán — resource `sales-contracts` (BE `OrderResources.SALES_CONTRACTS`). Chỉ khai báo mã FE đang dùng:
 * - `read`: không còn dùng cho lịch giao (đã chuyển sang `sales-order-delivery-batches:READ`, bên trên); giữ lại cho fixture
 *   / mock mô tả vai đọc hợp đồng. Seed BE: SALES_STAFF, SALES_MANAGER, ACCOUNTANT, PRODUCTION_COORDINATOR, SYSTEM_ADMIN.
 * - `update`: Sale dời cửa sổ giao (`POST /orders/{id}/delivery-batches/{batchId}/window-change`, docs 17 BR-28 "chỉ
 *   Sale"). Seed BE: SALES_STAFF + SYSTEM_ADMIN (PermissionMatrixTest).
 */
export const SALES_CONTRACT_PERMISSIONS = {
  read: "sales-contracts:READ",
  // WF-02 pha B: lập hợp đồng nháp (`POST /orders/{id}/contract`)
  create: "sales-contracts:CREATE",
  // Sửa nháp, gửi, huỷ hợp đồng; dời cửa sổ giao
  update: "sales-contracts:UPDATE",
  // Ghi nhận đã ký (`POST /orders/{id}/contract/signature`)
  approve: "sales-contracts:APPROVE",
} as const;

/**
 * Hàng đợi yêu cầu huỷ của khách (`GET /orders/cancellation-requests`) — resource `sales-order-cancellations`, action
 * READ (BE V20261022000200, tách khỏi `sales-orders:READ` để Kế toán đọc đơn không mở luôn hàng đợi). Seed BE:
 * SALES_STAFF + SYSTEM_ADMIN. Duyệt / từ chối là `ORDER_PERMISSIONS.cancel` (cùng resource, UPDATE). Resource này không
 * có VIEW_PAGE (BE `OrderCancellationsResourceDeclaration`: chỉ READ, UPDATE) nên trang gate bằng READ.
 */
export const CANCELLATION_REQUEST_PERMISSIONS = {
  read: "sales-order-cancellations:READ",
} as const;

/**
 * Hoàn tiền của đơn — resource `payment-refunds` (BE `RefundController`). FE đơn hàng chỉ ĐỌC kết quả tất toán sau huỷ; màn Kế toán (`@/constants/payment`) dùng thêm VIEW_PAGE / CREATE / UPDATE
 * (`GET /refunds/orders/{orderId}`): seed BE cấp READ cho ACCOUNTANT, SALES_STAFF, SALES_MANAGER, SYSTEM_ADMIN (và
 * khách, scope OWN). Ghi nhận / huỷ phiếu hoàn là việc của Kế toán ở màn thanh toán, không thuộc màn đơn.
 */
export const PAYMENT_REFUND_PERMISSIONS = {
  viewPage: "payment-refunds:VIEW_PAGE",
  read: "payment-refunds:READ",
  create: "payment-refunds:CREATE",
  update: "payment-refunds:UPDATE",
} as const;

/**
 * Phí của khách do Kế toán nhập (quyết định chủ dự án 18/12/2026, HOP-DONG-API-L6 §D, §E; seed V20270421006100 / 006200):
 * phí giao lại của quyết định giao lại do lỗi khách, và phụ phí đổi địa chỉ sau khi ký. READ (danh sách chờ nhập) / CREATE
 * (nhập một lần, 0 được): ACCOUNTANT, SYSTEM_ADMIN. Không có VIEW_PAGE — trang gate READ + CREATE.
 */
export const REDELIVERY_FEE_PERMISSIONS = {
  read: "sales-redelivery-fees:READ",
  create: "sales-redelivery-fees:CREATE",
} as const;

export const ADDRESS_CHANGE_FEE_PERMISSIONS = {
  read: "sales-address-change-fees:READ",
  create: "sales-address-change-fees:CREATE",
} as const;

/**
 * Thuế suất GTGT theo kỳ (chủ dự án 21/12/2026; seed BE V20270421009800, `TaxRatePeriodController`): ACCOUNTANT và
 * SYSTEM_ADMIN đủ 5 action. Chỉ kỳ chưa bắt đầu mới sửa / xoá — BE kiểm lại.
 */
export const TAX_RATE_PERIOD_PERMISSIONS = {
  viewPage: "sales-tax-rate-periods:VIEW_PAGE",
  read: "sales-tax-rate-periods:READ",
  create: "sales-tax-rate-periods:CREATE",
  update: "sales-tax-rate-periods:UPDATE",
  delete: "sales-tax-rate-periods:DELETE",
} as const;

/**
 * Đơn công nợ vượt hạn mức — resource `sales-order-credit-holds` (BE CreditHoldController,
 * SCRUM-427, seed V20261013000400): ACCOUNTANT có VIEW_PAGE/READ/APPROVE; SALES_STAFF và
 * ORDER_COORDINATOR chỉ VIEW_PAGE/READ (xem, không duyệt).
 */
export const CREDIT_HOLD_PERMISSIONS = {
  viewPage: "sales-order-credit-holds:VIEW_PAGE",
  read: "sales-order-credit-holds:READ",
  // Duyệt (`/credit-approval`) và từ chối (`/credit-rejection`) đều là APPROVE
  approve: "sales-order-credit-holds:APPROVE",
} as const;

/**
 * Hồ sơ công nợ khách — resource `customer-credit-profiles` (BE seed V20261013000400): ACCOUNTANT
 * VIEW_PAGE/READ/APPROVE, SALES_STAFF VIEW_PAGE/READ, ORDER_COORDINATOR READ. FE chỉ dùng READ —
 * `GET /orders/credit-position/{customerId}` (CreditHoldController#position) đòi đúng quyền này.
 */
export const CUSTOMER_CREDIT_PROFILE_PERMISSIONS = {
  read: "customer-credit-profiles:READ",
} as const;

/**
 * Phiếu nhận hàng — resource `procurement-goods-receipts` (BE GoodsReceiptController, PR #62).
 * Kiểm đếm, xác nhận, huỷ DRAFT và chuyển hàng sang khu QC đều là UPDATE.
 */
export const GOODS_RECEIPT_PERMISSIONS = {
  viewPage: "procurement-goods-receipts:VIEW_PAGE",
  read: "procurement-goods-receipts:READ",
  create: "procurement-goods-receipts:CREATE",
  update: "procurement-goods-receipts:UPDATE",
  approve: "procurement-goods-receipts:APPROVE",
} as const;

/**
 * Nhiệm vụ cất hàng — resource `warehouse-putaway-tasks` (BE `PutawayController`, docs 05). Seed: WAREHOUSE_STAFF,
 * WAREHOUSE_MANAGER, SYSTEM_ADMIN có cả ba. READ: danh sách + chi tiết kèm bin gợi ý; UPDATE: xác nhận cất một thùng.
 */
export const PUTAWAY_TASK_PERMISSIONS = {
  viewPage: "warehouse-putaway-tasks:VIEW_PAGE",
  read: "warehouse-putaway-tasks:READ",
  update: "warehouse-putaway-tasks:UPDATE",
} as const;

/**
 * Chuyến cất hàng — resource `warehouse-putaway-trips` (BE `PutawayTripController`, migration
 * V20261124000100). WAREHOUSE_STAFF: VIEW_PAGE/READ/UPDATE; APPROVE (đóng chuyến bỏ dở của người khác, docs 05 §2)
 * chỉ WAREHOUSE_MANAGER và SYSTEM_ADMIN.
 */
export const PUTAWAY_TRIP_PERMISSIONS = {
  viewPage: "warehouse-putaway-trips:VIEW_PAGE",
  read: "warehouse-putaway-trips:READ",
  update: "warehouse-putaway-trips:UPDATE",
  approve: "warehouse-putaway-trips:APPROVE",
} as const;

/**
 * Kết luận QC dòng nhận — resource `procurement-qc-tasks` (BE `POST …/lines/{id}/inspection`,
 * PR #62). Tách khỏi quyền phiếu nhận: NV QC kết luận, NV kho không (docs 03 §2).
 */
export const QC_TASK_PERMISSIONS = {
  viewPage: "procurement-qc-tasks:VIEW_PAGE",
  read: "procurement-qc-tasks:READ",
  approve: "procurement-qc-tasks:APPROVE",
} as const;

/**
 * Thùng có LPN — resource `inventory-stock-packages` (BE StockPackageController, SCRUM-473; seed
 * V20261020000700). CREATE = in / in lại nhãn thùng: NV kho + Quản lý kho; Planner và NV QC chỉ READ.
 */
export const STOCK_PACKAGE_PERMISSIONS = {
  viewPage: "inventory-stock-packages:VIEW_PAGE",
  read: "inventory-stock-packages:READ",
  create: "inventory-stock-packages:CREATE",
  update: "inventory-stock-packages:UPDATE",
} as const;

/**
 * Màn Đơn đặt NCC — resource `procurement-purchase-orders` (BE PurchaseOrderController).
 * VIEW_PAGE chỉ dùng cho menu + chặn route; mọi API đọc cần READ (BE Action.java, ADR-0004).
 */
export const PO_PERMISSIONS = {
  viewPage: "procurement-purchase-orders:VIEW_PAGE",
  read: "procurement-purchase-orders:READ",
  create: "procurement-purchase-orders:CREATE",
  // Gửi NCC, huỷ, nhận hàng, đóng thiếu, ghi nhận NCC phản hồi
  update: "procurement-purchase-orders:UPDATE",
  // Phê duyệt + khôi phục gửi NCC (`/delivery-recovery`)
  approve: "procurement-purchase-orders:APPROVE",
  export: "procurement-purchase-orders:EXPORT",
} as const;

/**
 * Sản phẩm, giá bán, ảnh theo biến thể — resource `product-products` (BE ProductResources.PRODUCTS,
 * PR #71). Logistics / chính sách tồn của SKU là `inventory-inventory-items` (BE PR #119).
 */
export const PRODUCT_PERMISSIONS = {
  viewPage: "product-products:VIEW_PAGE",
  read: "product-products:READ",
  create: "product-products:CREATE",
  // Sửa nháp, listing / giá bán, tải ảnh lên (biến thể là `product-variants`)
  update: "product-products:UPDATE",
  // Xuất bản / ngừng xuất bản / ngừng kinh doanh sản phẩm, xuất bản / ngừng xuất bản quy cách, xuất bản ảnh — docs 01
  // §5.1–5.2 (chốt lại 2026-12-04, vòng đời mới): chỉ Quản lý kinh doanh và System Admin. `product-lifecycle:APPROVE`
  // đã bị BE xoá (V20270314000100): ngừng kinh doanh nay cũng là quyền này.
  approve: "product-products:APPROVE",
  // Xoá sản phẩm Nháp (`DELETE /products/{id}`) — quyền riêng, có thể cấp hoặc thu hồi tách biệt
  delete: "product-products:DELETE",
} as const;

/**
 * Cấu trúc biến thể — resource `product-variants` (BE `ProductResources.VARIANTS`, khai báo ở
 * `ProductAttributeController`): trục biến thể (`PUT /products/{id}/axes`), thêm biến thể và sinh ma
 * trận là CREATE, sửa (và khoá SKU riêng) là UPDATE, ngừng dùng là APPROVE. Xuất bản / ngừng xuất bản quy cách là
 * `product-products:APPROVE`. Docs 01 §2 (chốt lại 2026-12-04): Sale chỉ còn READ — CREATE / UPDATE chỉ Quản lý kinh
 * doanh và System Admin.
 */
export const VARIANT_PERMISSIONS = {
  viewPage: "product-variants:VIEW_PAGE",
  read: "product-variants:READ",
  create: "product-variants:CREATE",
  update: "product-variants:UPDATE",
  approve: "product-variants:APPROVE",
} as const;

/**
 * Cấu hình in của biến thể (mẫu tuỳ biến) — resource `product-customization-templates` (BE
 * `CustomizationTemplateController`, `ProductResources.CUSTOMIZATION_TEMPLATES`; seed baseline
 * V20261111000000). READ: xem danh sách, chi tiết và link tải file model; CREATE: tạo mẫu (`POST`);
 * UPDATE: sửa mẫu, gửi file model / file tham chiếu, kích hoạt và ngừng dùng. Quản lý bán hàng và System
 * Admin giữ resource này; nhân viên bán hàng không (chủ dự án xác nhận) dù có quyền đọc sản phẩm.
 */
export const CUSTOMIZATION_TEMPLATE_PERMISSIONS = {
  viewPage: "product-customization-templates:VIEW_PAGE",
  read: "product-customization-templates:READ",
  create: "product-customization-templates:CREATE",
  update: "product-customization-templates:UPDATE",
} as const;

/**
 * Từ điển thuộc tính — resource `product-attributes` (BE `AttributeController`). Thêm / sửa / xoá một
 * giá trị là UPDATE của thuộc tính (không có quyền riêng cho giá trị).
 */
export const ATTRIBUTE_PERMISSIONS = {
  viewPage: "product-attributes:VIEW_PAGE",
  read: "product-attributes:READ",
  create: "product-attributes:CREATE",
  update: "product-attributes:UPDATE",
  delete: "product-attributes:DELETE",
} as const;

/**
 * Danh mục loại xe cho kế hoạch xếp xe (SCRUM-287) — resource `fulfillment-vehicle-types`
 * (BE PR #153 `VehicleTypeController`). READ: danh sách + chi tiết (nhân viên kho, quản lý kho,
 * điều phối đơn); UPDATE: thêm / sửa / ngừng dùng (quản lý kho). Không có DELETE.
 */
export const VEHICLE_TYPE_PERMISSIONS = {
  viewPage: "fulfillment-vehicle-types:VIEW_PAGE",
  read: "fulfillment-vehicle-types:READ",
  update: "fulfillment-vehicle-types:UPDATE",
} as const;

/**
 * Xe của công ty theo kho (docs 09 BR-48, XR-1) — resource `fulfillment-vehicles` (BE `VehicleController`). READ: danh
 * sách, số xe theo kho, nhật ký (người đọc loại xe); UPDATE: khai báo, sửa, đổi trạng thái, chuyển kho (Quản lý kho).
 * Người gắn kho chỉ thấy / sửa xe của kho mình — BE lọc.
 */
export const VEHICLE_PERMISSIONS = {
  viewPage: "fulfillment-vehicles:VIEW_PAGE",
  read: "fulfillment-vehicles:READ",
  update: "fulfillment-vehicles:UPDATE",
} as const;

/**
 * Hồ sơ tài xế theo kho (docs 09 §2 actor Tài xế, §3 `DriverProfile`, BR-48) — resource `fulfillment-drivers` (BE
 * `DriverController`). READ: danh sách, chi tiết, nhật ký; UPDATE: gắn hồ sơ, sửa, Ngưng / Làm lại, chuyển kho, danh sách
 * user có thể gắn. Seed cấp cho đúng các vai trò đang giữ `fulfillment-vehicles:*`. Người gắn kho chỉ thấy kho mình — BE lọc.
 */
export const DRIVER_PERMISSIONS = {
  viewPage: "fulfillment-drivers:VIEW_PAGE",
  read: "fulfillment-drivers:READ",
  update: "fulfillment-drivers:UPDATE",
} as const;

/**
 * Ước tính xếp xe trước đóng gói (SCRUM-287 PR EST, BE PR #160 `LoadEstimateController`) — resource
 * `fulfillment-load-estimates`. CREATE: tính ước tính (`POST /fulfillment/load-estimates`); READ: xem ước
 * tính hiện hành (`GET`). Seed: ORDER_COORDINATOR, WAREHOUSE_MANAGER, SYSTEM_ADMIN. Không có VIEW_PAGE:
 * ước tính mở từ chi tiết đơn, không có trang riêng.
 */
export const LOAD_ESTIMATE_PERMISSIONS = {
  create: "fulfillment-load-estimates:CREATE",
  read: "fulfillment-load-estimates:READ",
} as const;

/**
 * Kế hoạch xếp xe (SCRUM-287 PR D) — resource `fulfillment-load-plans`, BE `LoadPlanController`. READ: xem
 * danh sách, chi tiết, bố cục, đối chiếu (nhân viên kho, quản lý kho, điều phối đơn); CREATE: lập kế hoạch;
 * UPDATE: đổi đầu vào, tính, tính lại xe, xác nhận kiện chưa xếp, chốt, mở lại, huỷ (nhân viên kho, quản lý kho).
 */
export const LOAD_PLAN_PERMISSIONS = {
  viewPage: "fulfillment-load-plans:VIEW_PAGE",
  read: "fulfillment-load-plans:READ",
  create: "fulfillment-load-plans:CREATE",
  update: "fulfillment-load-plans:UPDATE",
} as const;

/**
 * Điều chỉnh tồn + sổ kho — BE `StockOperationsController` (develop 0f18f24), resource
 * `InventoryResources.STOCK_ITEMS` / `STOCK_ADJUSTMENTS` / `STOCK_MOVEMENTS`.
 */
export const INVENTORY_PERMISSIONS = {
  // Mở trang (menu + chặn route) — BE Action.VIEW_PAGE, ADR-0004. Tách khỏi READ (dữ liệu):
  // không quyền nào bao hàm quyền kia, nên trang cần cả hai.
  adjustmentViewPage: "inventory-stock-adjustments:VIEW_PAGE",
  movementViewPage: "inventory-stock-movements:VIEW_PAGE",
  // GET /inventory/adjustments, /inventory/adjustments/{id}
  adjustmentRead: "inventory-stock-adjustments:READ",
  // POST …/approval và …/rejection — bốn mắt vẫn do lifecycle + BE kiểm
  adjustmentApprove: "inventory-stock-adjustments:APPROVE",
  // POST /inventory/adjustments (tạo) và …/withdrawal (rút) — việc của NV kho
  stockUpdate: "inventory-stock-items:UPDATE",
  // GET /inventory/movements
  movementRead: "inventory-stock-movements:READ",
  // GET /inventory/stock-items?sku= (tồn theo SKU và vị trí) — gợi ý nguồn khi chuyển vị trí
  stockRead: "inventory-stock-items:READ",
} as const;

/**
 * Phiếu kiểm kê — resource `inventory-cycle-counts` (BE `CycleCountController`, seed V20260903000100,
 * V20261023000300, V20261028001000). READ / UPDATE: người đếm (NV kho) xem và đếm phiếu; CREATE: lập / giao
 * phiếu; APPROVE: thấy số sổ sách, yêu cầu đếm lại, huỷ phiếu (Quản lý kho). Docs 20 BR-07: ai có APPROVE
 * mới thấy sổ sách của phiếu kiểm mù.
 */
export const CYCLE_COUNT_PERMISSIONS = {
  viewPage: "inventory-cycle-counts:VIEW_PAGE",
  read: "inventory-cycle-counts:READ",
  create: "inventory-cycle-counts:CREATE",
  update: "inventory-cycle-counts:UPDATE",
  approve: "inventory-cycle-counts:APPROVE",
} as const;

/**
 * Hồ sơ hàng tồn (logistics + chính sách tồn của một SKU) — resource `inventory-inventory-items`
 * (BE PR #119 `InventoryItemController`, chỉ khai báo VIEW_PAGE / READ / UPDATE). Seed
 * V20260928006000: WAREHOUSE_MANAGER, INVENTORY_PLANNER mọi quyền; WAREHOUSE_STAFF,
 * PROCUREMENT_STAFF chỉ VIEW_PAGE / READ. Role catalog (ECOMMERCE_ADMIN, SALES_STAFF) không có quyền.
 */
export const INVENTORY_ITEM_PERMISSIONS = {
  viewPage: "inventory-inventory-items:VIEW_PAGE",
  // GET /inventory/items, GET /inventory/items/{id}
  read: "inventory-inventory-items:READ",
  // PUT /inventory/items/{id}/logistics, PUT …/policy
  update: "inventory-inventory-items:UPDATE",
} as const;

/**
 * Đợt báo giá theo giá vốn (BE PR #680, ADR-0021; seed V20270420000400, V20270420002410). Sale không giữ giá vốn lẫn %
 * (biết sàn + % tối thiểu là suy ra giá vốn — KE-HOACH 3.9). Khách không có mã nào.
 * - `sales-cost-sheets` VIEW_PAGE/READ: QLKD, Kế toán, Điều phối SX, Admin · CREATE: Kế toán, Admin.
 */
export const COST_SHEET_PERMISSIONS = {
  viewPage: "sales-cost-sheets:VIEW_PAGE",
  read: "sales-cost-sheets:READ",
  create: "sales-cost-sheets:CREATE",
} as const;

/** `sales-margin-policies` VIEW_PAGE/READ: QLKD, Kế toán, Điều phối SX, Admin · UPDATE (kể cả khung riêng): QLKD, Admin. */
export const MARGIN_POLICY_PERMISSIONS = {
  viewPage: "sales-margin-policies:VIEW_PAGE",
  read: "sales-margin-policies:READ",
  update: "sales-margin-policies:UPDATE",
} as const;

/**
 * Bảng giá khuôn: `sales-plate-prices` VIEW_PAGE/READ: Sale, QLKD, Điều phối SX, Kế toán, Admin · UPDATE: QLKD, Admin (cả sửa
 * tay tiền một bộ khuôn, `PUT /plate-sets/{id}/cost`).
 */
export const PLATE_PRICE_PERMISSIONS = {
  viewPage: "sales-plate-prices:VIEW_PAGE",
  read: "sales-plate-prices:READ",
  update: "sales-plate-prices:UPDATE",
} as const;

/** `production-plate-sets` VIEW_PAGE/READ: QLKD, Kế toán, Điều phối SX, Admin · UPDATE: Điều phối SX, Admin. */
export const PLATE_SET_PERMISSIONS = {
  viewPage: "production-plate-sets:VIEW_PAGE",
  read: "production-plate-sets:READ",
  update: "production-plate-sets:UPDATE",
} as const;

/**
 * Yêu cầu xin giá (HOP-DONG-API §11). Sale chốt yêu cầu, Điều phối xác nhận đáp ứng, Kế toán nhập giá vốn (mã
 * `sales-cost-sheets:CREATE`), Sale lập báo giá. Thay `sales-cost-requests` (thu hồi hết).
 * - `sales-pricing-requests` VIEW_PAGE/READ: Sale (khách mình), QLKD, Điều phối SX, Kế toán, Admin · CREATE (tạo, gửi
 *   lại) / UPDATE (huỷ): Sale, QLKD, Admin.
 */
export const PRICING_REQUEST_PERMISSIONS = {
  viewPage: "sales-pricing-requests:VIEW_PAGE",
  read: "sales-pricing-requests:READ",
  create: "sales-pricing-requests:CREATE",
  update: "sales-pricing-requests:UPDATE",
} as const;

/**
 * `production-pricing-routes` (mã giữ từ bước chọn tuyến cũ, chốt 20/12) VIEW_PAGE/READ (thông số tính giá, có xưởng):
 * Điều phối SX, Kế toán, Admin · UPDATE (xác nhận đáp ứng, trả lại Sale): Điều phối SX, Admin. Không có READ = không thấy
 * xưởng (Sale, QLKD).
 */
export const PRICING_ROUTE_PERMISSIONS = {
  viewPage: "production-pricing-routes:VIEW_PAGE",
  read: "production-pricing-routes:READ",
  update: "production-pricing-routes:UPDATE",
} as const;

/** `reporting-margins` VIEW_PAGE/READ: QLKD, Kế toán, Admin (báo cáo biên, cả xuất XLSX). */
export const MARGIN_REPORT_PERMISSIONS = {
  viewPage: "reporting-margins:VIEW_PAGE",
  read: "reporting-margins:READ",
} as const;

/**
 * Lịch sử khách (V20270420002410): `sales-customer-history:READ` Sale (khách mình), QLKD, Kế toán, Admin;
 * `sales-customer-history-margins:READ` (giá vốn lúc bán, biên) QLKD, Kế toán, Admin. Điều phối SX không có.
 */
export const CUSTOMER_HISTORY_PERMISSIONS = {
  read: "sales-customer-history:READ",
  marginsRead: "sales-customer-history-margins:READ",
} as const;

/**
 * Giá chuẩn theo quy cách — resource `catalog-standard-prices` (BE `StandardPriceController`,
 * `/api/v1/catalog/standard-prices`; kltn-docs 13 BR-04 sửa ngày 2026-11-26). Seed BE (V20261230000100): SALES_MANAGER và
 * SYSTEM_ADMIN đủ quyền; SALES_STAFF VIEW_PAGE / READ. Khách hàng không có resource này.
 */
export const STANDARD_PRICE_PERMISSIONS = {
  viewPage: "catalog-standard-prices:VIEW_PAGE",
  // GET /catalog/standard-prices?sku=, GET …/{sku}
  read: "catalog-standard-prices:READ",
  // POST …/{sku}
  create: "catalog-standard-prices:CREATE",
  // PUT …/{sku} (thay toàn bộ, cần version)
  update: "catalog-standard-prices:UPDATE",
  // DELETE …/{sku}?version=
  delete: "catalog-standard-prices:DELETE",
} as const;

/**
 * Sơ đồ kho — resource `warehouse-locations` (BE `LayoutController`): `GET /warehouses/{id}/layout`
 * và `GET /locations/{code}`. WAREHOUSE_STAFF có VIEW_PAGE/READ (seed V20260928006000).
 */
export const WAREHOUSE_LOCATION_PERMISSIONS = {
  // Trang bản đồ kho `/admin/warehouse-map` (`WarehouseLocationResourceDeclaration.route`)
  viewPage: "warehouse-locations:VIEW_PAGE",
  read: "warehouse-locations:READ",
  // Thêm zone / kệ / tầng / bin / khu vực / tường-cửa — chỉ Quản lý kho, System Admin (docs 06 §2)
  create: "warehouse-locations:CREATE",
  // Sửa và đổi trạng thái kệ / bin / khu vực, mở-đóng cửa
  update: "warehouse-locations:UPDATE",
  // Chỉ tường / cửa xoá hẳn được; kệ, bin, khu vực, zone không xoá (BR-04)
  delete: "warehouse-locations:DELETE",
} as const;

/**
 * Tổng quan tồn kho (SCRUM-438) — resource `InventoryResources.STOCK_ITEMS` / `RESERVATIONS`. Tồn kho và giữ chỗ là hai resource riêng; seed BE V20260903000100.
 */
export const INVENTORY_OVERVIEW_PERMISSIONS = {
  stockViewPage: "inventory-stock-items:VIEW_PAGE",
  stockRead: "inventory-stock-items:READ",
  reservationViewPage: "inventory-reservations:VIEW_PAGE",
  reservationRead: "inventory-reservations:READ",
} as const;

/**
 * Task xuất kho — resource `fulfillment-pick-lists` (BE FulfillmentController, SCRUM-43).
 * Chỉ còn quyền ĐỌC: danh sách / chi tiết task và dòng lấy hàng. Mọi thao tác ghi đã tách sang các
 * resource riêng bên dưới (BE PR #148) — `fulfillment-pick-lists:UPDATE` không còn bảo vệ endpoint nào.
 */
export const FULFILLMENT_PICK_PERMISSIONS = {
  viewPage: "fulfillment-pick-lists:VIEW_PAGE",
  read: "fulfillment-pick-lists:READ",
} as const;

/**
 * Giao / gán task — resource `fulfillment-task-assignment` (BE PR #148). CREATE: tạo task
 * (`POST /fulfillment/tasks`); UPDATE: danh sách người nhận (`GET /fulfillment/assignees`) và gán lại
 * (`PUT /tasks/{id}/assignment`). Seed: ORDER_COORDINATOR, WAREHOUSE_MANAGER, SYSTEM_ADMIN.
 */
export const FULFILLMENT_TASK_ASSIGNMENT_PERMISSIONS = {
  create: "fulfillment-task-assignment:CREATE",
  update: "fulfillment-task-assignment:UPDATE",
} as const;

/**
 * Giám sát task — resource `fulfillment-task-oversight` (BE PR #148). READ: danh sách task hiện MỌI task
 * của kho mình (thiếu quyền → chỉ task được gán cho mình) và xem được task dù không phải người được gán.
 * Seed: ORDER_COORDINATOR, WAREHOUSE_MANAGER, SYSTEM_ADMIN.
 */
export const FULFILLMENT_TASK_OVERSIGHT_PERMISSIONS = {
  read: "fulfillment-task-oversight:READ",
} as const;

/**
 * Lấy hàng — resource `fulfillment-picking` (BE PR #148). UPDATE: bắt đầu / hoàn tất lấy hàng, xác nhận
 * dòng, trả hàng về vị trí. READ: `GET /fulfillment/put-backs`. Seed: WAREHOUSE_STAFF,
 * WAREHOUSE_MANAGER, SYSTEM_ADMIN.
 */
export const FULFILLMENT_PICKING_PERMISSIONS = {
  read: "fulfillment-picking:READ",
  update: "fulfillment-picking:UPDATE",
} as const;

/**
 * Hàng chờ / phiên đóng gói và tải artifact thiết kế — resource `fulfillment-packages`
 * (BE FulfillmentResources.PACKAGES). READ: `GET /packing-queue`, `GET /tasks/{id}/packing-session`,
 * tải artifact. `fulfillment-packages:CREATE` không còn bảo vệ endpoint nào (BE PR #148): thao tác đóng
 * gói là `fulfillment-packing:UPDATE`. BE đã bỏ bước kiểm tra thiết kế lúc đóng gói.
 */
export const FULFILLMENT_PACKAGE_PERMISSIONS = {
  viewPage: "fulfillment-packages:VIEW_PAGE",
  read: "fulfillment-packages:READ",
} as const;

/**
 * Thao tác đóng gói — resource `fulfillment-packing` (BE PR #148). UPDATE: nhận đơn, tạo / quét / niêm
 * phong / mở lại / huỷ kiện, hoàn tất đóng gói (và người đóng gói xem được task đã lấy xong). READ: nhãn
 * kiện. APPROVE: làm hộ / tiếp quản phiên của người đóng khác. Seed: UPDATE + READ cho WAREHOUSE_STAFF,
 * WAREHOUSE_MANAGER; APPROVE chỉ WAREHOUSE_MANAGER; SYSTEM_ADMIN đủ.
 */
export const FULFILLMENT_PACKING_PERMISSIONS = {
  read: "fulfillment-packing:READ",
  update: "fulfillment-packing:UPDATE",
  approve: "fulfillment-packing:APPROVE",
} as const;

/**
 * Giao phiên kiểm thùng đang làm cho nhân viên kho khác — resource `fulfillment-packing-assignment` (BE
 * `PUT /fulfillment/tasks/{id}/packing-assignment`, docs 08 BR-12, V20270206000100). Seed: WAREHOUSE_MANAGER, SYSTEM_ADMIN.
 */
export const FULFILLMENT_PACKING_ASSIGNMENT_PERMISSIONS = {
  update: "fulfillment-packing-assignment:UPDATE",
} as const;

/**
 * Khách hàng B2B — resource `customer-customers` (BE CustomerController + CustomerOnboardingController,
 * SCRUM-450). CREATE = Sales tạo khách + gửi / gửi lại lời mời portal (seed V20261017000100: SALES_STAFF,
 * ECOMMERCE_ADMIN, SYSTEM_ADMIN). Đổi trạng thái dùng resource `customer-status` riêng;
 * Sales có quyền duyệt khách nhưng không được khoá / mở lại tài khoản.
 */
export const CUSTOMER_PERMISSIONS = {
  viewPage: "customer-customers:VIEW_PAGE",
  read: "customer-customers:READ",
  create: "customer-customers:CREATE",
  update: "customer-customers:UPDATE",
  approve: "customer-status:APPROVE",
} as const;

/** Sổ địa chỉ của khách — resource `customer-addresses` (BE CustomerAddressController `GET /customers/{id}/addresses`). */
export const CUSTOMER_ADDRESS_PERMISSIONS = {
  read: "customer-addresses:READ",
  create: "customer-addresses:CREATE",
  update: "customer-addresses:UPDATE",
} as const;

/**
 * Điều khoản thanh toán của khách — resource `customer-credit-profiles` (BE CreditProfileController).
 * APPROVE = người duyệt công nợ hiện có (BR-02). Quyết định B1 (2026-10-13): Sales chỉ chọn
 * PREPAID / DEPOSIT lúc tạo khách, KHÔNG có quyền cấp CREDIT.
 */
export const CREDIT_PROFILE_PERMISSIONS = {
  read: "customer-credit-profiles:READ",
  approve: "customer-credit-profiles:APPROVE",
} as const;

/**
 * Báo giá B2B — resource `sales-quotes` (BE QuoteController, SCRUM-448).
 * Chuyển báo giá đã chấp nhận thành đơn dùng `sales-quote-conversions:CREATE` riêng,
 * để điều phối đơn được chuyển mà không có quyền sửa nội dung báo giá.
 */
export const QUOTE_PERMISSIONS = {
  viewPage: "sales-quotes:VIEW_PAGE",
  read: "sales-quotes:READ",
  create: "sales-quotes:CREATE",
  // Sửa nháp, gửi, mở bản sửa, huỷ
  update: "sales-quotes:UPDATE",
  convert: "sales-quote-conversions:CREATE",
  // Phía khách: chấp nhận / yêu cầu sửa
  approve: "sales-quotes:APPROVE",
} as const;

/**
 * Duyệt giá báo giá — resource `sales-quote-price-approvals` (BE `QuotePriceApprovalsResourceDeclaration`, kltn-docs 14
 * BR-10 sửa ngày 2026-11-26): `POST /quotes/{id}/price-approval` và `/price-rejection`. Seed: SALES_MANAGER, SYSTEM_ADMIN.
 * Rút lại yêu cầu duyệt (`/price-review-withdrawal`) dùng `sales-quotes:UPDATE` của Sales.
 */
export const QUOTE_PRICE_APPROVAL_PERMISSIONS = {
  approve: "sales-quote-price-approvals:APPROVE",
} as const;

/**
 * Đơn sản xuất — resource `production-orders` (BE `OrderResources.PRODUCTION_ORDERS`, PermissionMatrixTest; docs 17
 * §4.3, BR-23). CREATE / UPDATE: Điều phối sản xuất (lập, sửa nháp, gửi xưởng, ghi nhận nhận đơn, ngày dự kiến, bắt đầu
 * sản xuất, huỷ, đóng, vòng mẫu in). READ: Sales Manager, Sale, Quản lý kho (BE lọc theo kho).
 * Chốt lại 2026-11-20 (BE V20261213000200): bỏ bước duyệt — `production-orders:APPROVE` đã xoá; Sales Manager chỉ xem và
 * được báo khi một đơn được gửi (`production-order-sends:READ`, chỉ là đối tượng nhận thông báo, FE không gate theo nó).
 */
export const PRODUCTION_ORDER_PERMISSIONS = {
  viewPage: "production-orders:VIEW_PAGE",
  read: "production-orders:READ",
  create: "production-orders:CREATE",
  update: "production-orders:UPDATE",
} as const;

/**
 * Bàn giao thùng đã in cho kho đếm — resource `production-handovers` (BE V20270422000510): bàn giao và rút bàn giao đều
 * là CREATE. Điều phối sản xuất và Quản trị; không vai kho nào có (kho đếm, không tự bàn giao).
 */
export const PRODUCTION_HANDOVER_PERMISSIONS = {
  create: "production-handovers:CREATE",
} as const;

/**
 * Xưởng in của kho — resource `workshops` (BE `OrderResources.WORKSHOPS`, V20270422000400): Điều phối sản xuất thêm / sửa /
 * ngừng dùng; Quản lý kinh doanh chỉ đọc. BE không có mã VIEW_PAGE: trang mở bằng READ.
 */
export const WORKSHOP_PERMISSIONS = {
  read: "workshops:READ",
  create: "workshops:CREATE",
  update: "workshops:UPDATE",
} as const;

/** Lịch sản xuất — resource `production-schedule` (docs 17 §4.12 bước 47): Điều phối SX, Sale, QLKD, Quản lý kho. */
export const PRODUCTION_SCHEDULE_PERMISSIONS = {
  viewPage: "production-schedule:VIEW_PAGE",
  read: "production-schedule:READ",
} as const;

/**
 * Cờ trễ trên trang đơn — resource `delay-alerts` (docs 17 §4.12 bước 49): Sale, Sales Manager, Quản lý kho và (BE
 * V20261209000400) Điều phối sản xuất. BE tự bỏ `DELIVERY_LATE` khỏi danh sách với ai thiếu `delivery-delay-alerts:READ`
 * (Điều phối sản xuất — BR-30), nên FE không lọc lại.
 */
export const DELAY_ALERT_PERMISSIONS = {
  read: "delay-alerts:READ",
} as const;

/**
 * Thiết kế đã khách xác nhận — `design-snapshots` (BE PR #109 `DesignSnapshotController`, cấp cho SALES_STAFF ở
 * V20261017000800). Chỉ back-office; BE từ chối khách hàng dù khách cũng có mã quyền này.
 */
export const DESIGN_SNAPSHOT_PERMISSIONS = {
  read: "design-snapshots:READ",
} as const;

/**
 * Thiết kế của khách — `design-designs` (BE `DesignReviewController`, `DesignWorkflowController`; seed
 * V20261111000000, V20261213000200). VIEW_PAGE / READ có cả SALES_STAFF, SALES_MANAGER; APPROVE (hàng đợi duyệt, duyệt /
 * trả lại) chỉ PRODUCTION_COORDINATOR và SYSTEM_ADMIN — menu duyệt gate bằng `approve`, không bằng `viewPage`.
 */
export const DESIGN_PERMISSIONS = {
  viewPage: "design-designs:VIEW_PAGE",
  read: "design-designs:READ",
  approve: "design-designs:APPROVE",
} as const;

/**
 * Cấu hình in — `product-print-methods` (BE `PrintMethodController`, nhánh feat/design-print-methods; FE-02 §6). Một mã
 * cho mọi API cấu hình in (cách in, loại sản phẩm in, ngoại lệ, tra quy cách, lịch sử). Xem: Sale, Quản lý KD, Điều phối,
 * Quản trị; tạo / sửa / bật tắt: Quản lý KD, Điều phối (quyết định 14/12/2026), Quản trị. READ also opens
 * `GET /print-product-types` for the cost sheet list's type filter; the Accountant lacks it and filters by the types of
 * the rows on screen.
 */
export const PRINT_METHOD_PERMISSIONS = {
  viewPage: "product-print-methods:VIEW_PAGE",
  read: "product-print-methods:READ",
  create: "product-print-methods:CREATE",
  update: "product-print-methods:UPDATE",
} as const;

/**
 * Kho mẫu của studio — `design-library` (BE `DesignLibraryItemController`, `DesignLibraryGroupController`; docs 12
 * §4.13): SALES_MANAGER, SYSTEM_ADMIN đủ năm mã. Sửa, thay file, hiện / ẩn và nhóm đều là UPDATE.
 */
export const DESIGN_LIBRARY_PERMISSIONS = {
  viewPage: "design-library:VIEW_PAGE",
  read: "design-library:READ",
  create: "design-library:CREATE",
  update: "design-library:UPDATE",
  delete: "design-library:DELETE",
} as const;

/**
 * Nhân viên Sale xem trước bản khách gửi — `design-sales-reviews` (BE `DesignSalesReviewController`, nhánh
 * feat/design-print-methods; FE-02 §6): SALES_STAFF, SALES_MANAGER, SYSTEM_ADMIN. Phạm vi: Sale thấy lượt của khách mình
 * phụ trách hoặc được phân che, Quản lý KD thấy mọi lượt; ngoài phạm vi BE trả 404. Chuyển duyệt / trả lại = APPROVE.
 */
export const DESIGN_SALES_REVIEW_PERMISSIONS = {
  viewPage: "design-sales-reviews:VIEW_PAGE",
  read: "design-sales-reviews:READ",
  approve: "design-sales-reviews:APPROVE",
} as const;

/**
 * Yêu cầu báo giá thiết kế — mã `design-quote-requests` giữ nguyên sau khi bỏ yêu cầu từng bản (BE PR #560); màn của nó là
 * `/admin/design-project-quote-requests` (BE `DesignProjectQuoteRequestController`; SALES_STAFF, SALES_MANAGER).
 */
export const DESIGN_QUOTE_REQUEST_PERMISSIONS = {
  viewPage: "design-quote-requests:VIEW_PAGE",
  read: "design-quote-requests:READ",
  update: "design-quote-requests:UPDATE",
} as const;

/**
 * Mã vai trò tài khoản cửa hàng (storefront) — BE `Role.CUSTOMER`. CHỈ dùng ở cổng back-office
 * (`lib/auth/back-office.ts`, gương BE `ScopeGuards` / `CurrentUser#isPortalCustomer`) để tách phạm vi dữ liệu
 * khách hàng khỏi back-office. Không phải mã quyền: quyền thao tác luôn theo mã quyền ở file này.
 */
export const PORTAL_CUSTOMER_ROLE = "CUSTOMER";

/**
 * Xem lô giao / chuyến xe / bên vận chuyển — resource `fulfillment-shipments` (BE `ShipmentController`,
 * `DispatchController` đọc). Ghi đã tách sang các resource bên dưới (BE PR #148):
 * `fulfillment-shipments:CREATE/UPDATE` không còn bảo vệ endpoint nào.
 */
export const SHIPMENT_PERMISSIONS = {
  viewPage: "fulfillment-shipments:VIEW_PAGE",
  read: "fulfillment-shipments:READ",
} as const;

/**
 * Xếp xe & bàn giao — resource `fulfillment-dispatch` (BE `DispatchController`, chỉ có UPDATE): ghi nhận đặt xe, huỷ đặt xe,
 * bắt đầu xếp, quét / gỡ quét kiện, dỡ kiện, nhập mã vận đơn trước khi rời kho, bàn giao. Seed: WAREHOUSE_STAFF,
 * WAREHOUSE_MANAGER, SYSTEM_ADMIN.
 */
export const FULFILLMENT_DISPATCH_PERMISSIONS = {
  update: "fulfillment-dispatch:UPDATE",
} as const;

/**
 * Huỷ có kiểm soát sau khi đã bắt đầu xếp hàng (SCRUM-474 UNLOAD-DESIGN, docs 09 BR-14) — resource
 * `fulfillment-controlled-cancellations`, một mã quyền cho cả ba việc của quản lý kho: huỷ có kiểm soát cả kế hoạch
 * (`POST /load-plans/{id}/controlled-cancellation`), huỷ có kiểm soát MỘT xe (`POST /loads/{id}/controlled-cancellation`)
 * và xác nhận dỡ kiện không cần quét khi nhãn hỏng (`POST /loads/{id}/unload-overrides`).
 * Seed V20261029007100: WAREHOUSE_MANAGER, SYSTEM_ADMIN. Quét dỡ kiện vẫn là `fulfillment-dispatch:UPDATE`.
 */
export const FULFILLMENT_CONTROLLED_CANCELLATION_PERMISSIONS = {
  update: "fulfillment-controlled-cancellations:UPDATE",
} as const;

/**
 * Nhập mã vận đơn hàng loạt từ file (BE `WaybillImportController`, docs 09 §4.4, BR-25): READ = tải file mẫu + xem
 * các lần nhập; CREATE = xem trước + nhập file. BE V20261108001500 seed: WAREHOUSE_STAFF, WAREHOUSE_MANAGER, SYSTEM_ADMIN.
 */
export const FULFILLMENT_WAYBILL_IMPORT_PERMISSIONS = {
  read: "fulfillment-waybill-imports:READ",
  create: "fulfillment-waybill-imports:CREATE",
} as const;

/**
 * Ghi mốc hành trình của chuyến (BE `DispatchController` `POST /fulfillment/loads/{id}/tracking-milestones`, docs 09 §4.5,
 * BR-36; BE #569): chỉ có UPDATE (không VIEW_PAGE / READ — mốc đi cùng chuyến). Seed: WAREHOUSE_MANAGER, SYSTEM_ADMIN;
 * BE kiểm thêm kho của chuyến trong phạm vi.
 */
export const FULFILLMENT_TRACKING_MILESTONE_PERMISSIONS = {
  update: "fulfillment-tracking-milestones:UPDATE",
} as const;

/**
 * Kết quả giao — resource `fulfillment-delivery-outcomes` (BE PR #148, docs 09 BR-02).
 * UPDATE một mình = chỉ ghi HÀNG HOÀN VỀ KHO (RETURNED); ĐÃ GIAO / GIAO THẤT BẠI cần thêm APPROVE
 * (kéo theo đơn và công nợ). Seed: UPDATE cho ORDER_COORDINATOR, WAREHOUSE_MANAGER; APPROVE cho
 * ORDER_COORDINATOR; SYSTEM_ADMIN đủ.
 */
export const FULFILLMENT_DELIVERY_OUTCOME_PERMISSIONS = {
  update: "fulfillment-delivery-outcomes:UPDATE",
  approve: "fulfillment-delivery-outcomes:APPROVE",
} as const;

/**
 * Sửa tay kết quả giao khi bên vận chuyển báo sai — `POST /fulfillment/shipments/{id}/delivery-outcome-correction` (docs 09 §4.3
 * bước 5, E17). BE seed: WAREHOUSE_MANAGER, SYSTEM_ADMIN.
 */
export const FULFILLMENT_DELIVERY_CORRECTION_PERMISSIONS = {
  update: "fulfillment-delivery-corrections:UPDATE",
} as const;

/**
 * Danh mục kho — resource `warehouse-warehouses` (BE WarehouseController: GET /warehouses = READ).
 * Seed V20260928006000: WAREHOUSE_MANAGER, WAREHOUSE_STAFF, INVENTORY_PLANNER, PROCUREMENT_STAFF;
 * V20261017000800 thêm SALES_STAFF; QC_STAFF không có.
 */
/**
 * Bảng sức chứa kho — resource `warehouse-capacity` (BE `OrderResources.WAREHOUSE_CAPACITY`, seed
 * V20261125000100): Quản lý kho (chỉ kho được gán — BE tự thu hẹp), Sale, Điều phối sản xuất, Quản lý kinh doanh
 * (docs 06 §2). Sửa hệ số sử dụng đi qua `PUT /warehouses/{id}` nên cần `warehouse-warehouses:UPDATE`.
 */
export const WAREHOUSE_CAPACITY_PERMISSIONS = {
  viewPage: "warehouse-capacity:VIEW_PAGE",
  read: "warehouse-capacity:READ",
  warehouseRead: "warehouse-warehouses:READ",
  warehouseUpdate: "warehouse-warehouses:UPDATE",
} as const;

export const WAREHOUSE_PERMISSIONS = {
  // Trang danh mục kho `/admin/warehouses` (`WarehouseController` @PermissionResource route)
  viewPage: "warehouse-warehouses:VIEW_PAGE",
  read: "warehouse-warehouses:READ",
  locationsRead: "warehouse-locations:READ",
  // Khai báo kho mới — `POST /warehouses` (Quản lý kho / System Admin, docs 06 §2)
  create: "warehouse-warehouses:CREATE",
  update: "warehouse-warehouses:UPDATE",
} as const;

/** BE develop IdentityResources / IdentityController: read-only RBAC screen APIs. */
export const IDENTITY_PERMISSIONS = {
  rolesRead: "identity-roles:READ",
  /** Tạo vai trò tuỳ chỉnh — `POST /identity/roles` (BE PR #72, SCRUM-455). */
  rolesCreate: "identity-roles:CREATE",
  /** Đổi tên / mô tả / phạm vi dữ liệu của vai trò tuỳ chỉnh — `PATCH /identity/roles/{code}`. */
  rolesUpdate: "identity-roles:UPDATE",
  /** Xoá vai trò tuỳ chỉnh không còn ai giữ — `DELETE /identity/roles/{code}` (chỉ SYSTEM_ADMIN trong seed). */
  rolesDelete: "identity-roles:DELETE",
  rbacRead: "identity-rbac:READ",
  rbacApprove: "identity-rbac:APPROVE",
  /**
   * Tài khoản nhân viên — BE `UserManagementController` (PR #72, SCRUM-454): danh sách / chi tiết = READ,
   * tạo = CREATE; sửa hồ sơ, gán vai trò / kho, khoá, vô hiệu hoá, đặt lại mật khẩu đều là UPDATE.
   */
  usersRead: "identity-users:READ",
  usersCreate: "identity-users:CREATE",
  usersUpdate: "identity-users:UPDATE",
} as const;

export const PERMISSION_QUERY = {
  path: "/identity/me/permissions",
  staleTime: 30_000,
} as const;
export const PERMISSION_UI = {
  deniedTitle: "Không có quyền truy cập",
  deniedDescription: "Bạn không có quyền mở trang này.",
  /** Vòng kiểm 3 (P1): trang 403 nói cần quyền gì và nhờ ai — không để người dùng tự đoán. */
  deniedNeeds: "Trang này cần quyền:",
  deniedWhoToAsk:
    "Nhờ quản trị hệ thống cấp quyền này cho vai trò của bạn ở trang Phân quyền. Nếu việc này thuộc người khác, hỏi quản lý trực tiếp của bạn.",
  backHome: "Về trang chủ",
  errorTitle: "Không thể tải quyền truy cập",
  retry: "Thử lại",
  productCreateDenied: "Bạn không có quyền tạo sản phẩm.",
  customerCreateDenied: "Bạn không có quyền tạo khách hàng.",
  quoteCreateDenied: "Bạn không có quyền tạo báo giá.",
  demoContext: "Chỉ đổi nhãn vai trò demo; quyền vẫn lấy từ phiên đăng nhập.",
  backOfficeDeniedTitle: "Tài khoản không dùng được trang quản trị",
  backOfficeDeniedDescription:
    "Trang quản trị chỉ dành cho nhân viên. Tài khoản khách hàng không vào được khu vực này.",
  logout: "Đăng xuất",
} as const;

/**
 * Báo cáo bán hàng (SCRUM-345) — resource `reporting-reports` (BE `ReportController`,
 * `/api/v1/reports`). READ: doanh số theo ngày, top SKU, đơn theo trạng thái, tổng hợp; EXPORT:
 * tính lại số liệu (`POST /reports/rebuild`, chỉ quản trị). Truy cập theo READ (quyết định DASH-KPI).
 */
export const REPORTING_PERMISSIONS = {
  viewPage: "reporting-reports:VIEW_PAGE",
  read: "reporting-reports:READ",
  export: "reporting-reports:EXPORT",
} as const;

/**
 * Sửa lý do giao thất bại khi đã biết lý do thật — `POST /fulfillment/shipments/{id}/failure-reason-correction` (docs 09
 * edge "hoàn hàng khi còn Handed Over"). Cùng mã quyền sửa tay kết quả giao. BE seed: WAREHOUSE_MANAGER, SYSTEM_ADMIN.
 */
export const SHIPMENT_FAILURE_REASON_PERMISSIONS = {
  correct: "fulfillment-delivery-corrections:UPDATE",
} as const;

/**
 * File vận đơn và POD của một đơn — `GET /fulfillment/orders/{id}/delivery-documents` (docs 09 §2: Sale gửi khách khi
 * khách xin qua chat). BE seed: SALES_STAFF, SALES_MANAGER, SYSTEM_ADMIN; khách không có (BR-05).
 */
export const ORDER_DELIVERY_DOCUMENT_PERMISSIONS = {
  read: "fulfillment-delivery-documents:READ",
} as const;

/**
 * Huỷ lô giao Sẵn sàng xuất — `POST /fulfillment/shipments/{id}/cancellation` (docs 09 §5.1, RTM-RTDCANCEL). BE seed:
 * WAREHOUSE_MANAGER, SYSTEM_ADMIN.
 */
export const SHIPMENT_CANCELLATION_PERMISSIONS = {
  update: "fulfillment-shipment-cancellations:UPDATE",
} as const;

/**
 * Hồ sơ pháp lý của khách (địa chỉ đăng ký, người đại diện, email hoá đơn, tài khoản ngân hàng) — resource riêng
 * `customer-legal-profiles` của BE `CustomerLegalProfileController` (`GET` / `PUT /customers/{id}/legal-profile`). Seed
 * V20261120000100: SALES_STAFF, SALES_MANAGER, ACCOUNTANT, SYSTEM_ADMIN đều READ + UPDATE. Hợp đồng không lập được khi
 * khách chưa có hồ sơ này (409 `CUSTOMER_LEGAL_PROFILE_MISSING`).
 */
export const CUSTOMER_LEGAL_PROFILE_PERMISSIONS = {
  read: "customer-legal-profiles:READ",
  update: "customer-legal-profiles:UPDATE",
} as const;

/* ── Màn theo vai trò, đợt 1 (HOP-DONG-API-1 §B1/§B7, BE migration V20270130000100) ──────────────────────── */

/**
 * Thương hiệu — resource riêng `product-taxonomy` (BE `ProductResources.TAXONOMY`), tách khỏi
 * `product-products`. Đọc vẫn là `product-products:READ`. Từ 2026-12-04 (docs 01 §2) Sale cũng không còn sửa sản phẩm.
 * Seed: chép cho mọi vai trò giữ `product-products:CREATE/UPDATE` trừ Sale (QUYET-DINH F3) — hệ thống: SM, SA.
 */
export const PRODUCT_TAXONOMY_PERMISSIONS = {
  create: "product-taxonomy:CREATE",
  update: "product-taxonomy:UPDATE",
} as const;

/**
 * Slug và SEO của trang quy cách trên storefront — `PUT /products/{id}/variants/{variantId}/ecommerce` (BE
 * `CatalogListingsResourceDeclaration`; sản phẩm không còn slug/SEO riêng, kltn-docs 13 chốt lại 2026-12-02).
 * Xuất bản / ngừng xuất bản quy cách là `product-products:APPROVE`. Seed: SM, SA.
 */
export const CATALOG_LISTING_PERMISSIONS = {
  update: "catalog-listings:UPDATE",
} as const;

/**
 * Phạm vi hoá đơn điện tử (BE `InvoicingResources`, QUYET-DINH F1/F5):
 * - `allCustomers`: đọc hoá đơn của mọi khách và bảng kê (`GET /einvoices/register`) — SM, ACC, SA. Không có mã này
 *   thì BE chỉ trả hoá đơn của khách người gọi phụ trách / đang lo thay / khách chưa có Sale (404 cho hoá đơn khác).
 * - `providerCalls`: nhật ký gọi nhà cung cấp hoá đơn (`GET /einvoices/{id}/provider-calls`) — ACC, SA.
 * - `resendEmail`: gửi lại e-mail hoá đơn (`POST /einvoices/{id}/email`) — SS, SM, ACC, SA; thay cho
 *   `customer-legal-profiles:UPDATE` (Kế toán mất quyền sửa hồ sơ pháp lý nhưng vẫn gửi lại được).
 */
export const EINVOICE_SCOPE_PERMISSIONS = {
  allCustomers: "einvoices-all-customers:READ",
  providerCalls: "einvoice-provider-calls:READ",
  resendEmail: "einvoice-mails:UPDATE",
} as const;

/**
 * Phiếu đơn sản xuất và hồ sơ in của từng dòng (BE `OrderResources.PRODUCTION_DISPATCH`): `GET /production-orders/{id}/slip`,
 * `…/lines/{lineId}/dossier`; không có mã này thì BE bỏ `acceptanceNote` khỏi đơn (QUYET-DINH B6, F4). Seed: PC, SM, WM, SA.
 */
export const PRODUCTION_DISPATCH_PERMISSIONS = {
  read: "production-dispatch:READ",
} as const;

/**
 * Lịch thanh toán mặc định của khách — resource `customer-payment-schedules` (BE `PaymentScheduleController`):
 * READ xem lịch và hàng chờ duyệt (`GET /customers/payment-schedules`), UPDATE đề xuất / lưu (Sale chỉ khách mình
 * phụ trách — BR-S12), APPROVE duyệt lịch có đợt sau giao (Kế toán). Seed sau đợt 1: UPDATE = SS, ACC, SA.
 */
export const PAYMENT_SCHEDULE_PERMISSIONS = {
  read: "customer-payment-schedules:READ",
  update: "customer-payment-schedules:UPDATE",
  approve: "customer-payment-schedules:APPROVE",
} as const;

/** Truy xuất lô — resource `inventory-lot-traces` (BE `LotTraceController`, `/inventory/lots`). */
export const LOT_TRACE_PERMISSIONS = {
  viewPage: "inventory-lot-traces:VIEW_PAGE",
  read: "inventory-lot-traces:READ",
} as const;

/** Báo cáo Xuất–nhập–tồn — resource `reporting-stock-summary` (BE `/reports/stock-summary`, `/lines`, export). */
export const STOCK_SUMMARY_PERMISSIONS = {
  viewPage: "reporting-stock-summary:VIEW_PAGE",
  read: "reporting-stock-summary:READ",
  export: "reporting-stock-summary:EXPORT",
} as const;

/**
 * Bảng giá vận chuyển theo khoảng cách (VC-14) — resource `sales-freight-budget-settings`. Từ 18/12 không còn phí vận chuyển
 * trên báo giá (QUYET-DINH 18/12): màn "Tham số vận chuyển" không hiện khối này nữa; mã còn ở BE tới khi lane L6 bỏ.
 */
export const FREIGHT_BUDGET_SETTING_PERMISSIONS = {
  read: "sales-freight-budget-settings:READ",
  update: "sales-freight-budget-settings:UPDATE",
} as const;

/**
 * Màn tài chính (duyệt 05/12/2026: "Việc của bạn" của Kế toán, Tổng quan tài chính, Thanh toán theo hợp đồng, công nợ một
 * khách) — resource `reporting-finance` (BE `/reports/finance/**`): Kế toán, Quản trị hệ thống và QLKD (V20270325000400,
 * quyết định 05/12). READ đọc số liệu và
 * các danh sách drill-down; trang cần thêm VIEW_PAGE.
 */
export const REPORTING_FINANCE_PERMISSIONS = {
  viewPage: "reporting-finance:VIEW_PAGE",
  read: "reporting-finance:READ",
} as const;

/**
 * Sổ dòng tiền (duyệt 05/12/2026) — resource `payment-bank-ledger` (BE `BankLedgerController`): chỉ Kế toán và Quản trị hệ
 * thống. READ đọc sổ + danh sách phiếu thu tay; EXPORT = file Excel; UPDATE = nhập số dư đầu kỳ.
 */
export const BANK_LEDGER_PERMISSIONS = {
  viewPage: "payment-bank-ledger:VIEW_PAGE",
  read: "payment-bank-ledger:READ",
  export: "payment-bank-ledger:EXPORT",
  update: "payment-bank-ledger:UPDATE",
} as const;

/**
 * Công tắc ghép đơn trên xe (QUYET-DINH VC-13; HOP-DONG-API §2.1 `V20270203000130`; BE #569 bỏ ngân sách chuyến, duyệt vượt,
 * % dự phòng / ngưỡng và báo cáo lãi lỗ). Không gắn theo tên vai trò — BE seed:
 * - `fulfillment-consolidation-settings`: READ = mọi vai trò lập / sửa kế hoạch xếp xe, QLKD, Admin; UPDATE = Admin (VC-13).
 */
export const CONSOLIDATION_SETTING_PERMISSIONS = {
  read: "fulfillment-consolidation-settings:READ",
  update: "fulfillment-consolidation-settings:UPDATE",
} as const;

/**
 * Gợi ý địa chỉ Goong khi gõ — resource `address-suggestions` (BE AddressSuggestionController, kltn-docs 18 BR-13):
 * cấp cho mọi vai trò nhập được địa chỉ (sổ địa chỉ, đổi địa chỉ giao, điểm lấy hàng — migration V20270201000400).
 */
export const ADDRESS_SUGGESTION_PERMISSIONS = {
  read: "address-suggestions:READ",
} as const;

/** Tên tiếng Việt của hành động trong mã quyền `resource:ACTION` — dùng ở trang 403. */
export const PERMISSION_ACTION_LABELS = {
  VIEW_PAGE: "mở trang",
  READ: "xem",
  CREATE: "tạo",
  UPDATE: "sửa",
  DELETE: "xoá",
  APPROVE: "duyệt",
  EXPORT: "xuất file",
} as const;

/**
 * Tên nghiệp vụ của resource hay gặp ở trang 403 (vòng kiểm 3, P1). Resource không có ở đây hiện bằng mã gốc — vẫn đúng
 * để quản trị hệ thống tra ở trang Phân quyền.
 */
export const PERMISSION_RESOURCE_LABELS: Readonly<Record<string, string>> = {
  "production-orders": "Đơn sản xuất",
  "production-handovers": "Bàn giao cho kho",
  "production-schedule": "Lịch và tiến độ sản xuất",
  "production-samples": "Mẫu in",
  workshops: "Xưởng in",
  "sales-quotes": "Báo giá",
  "sales-quote-price-approvals": "Duyệt giá báo giá",
  "sales-contracts": "Hợp đồng bán",
  "sales-orders": "Đơn bán",
  "customer-customers": "Khách hàng",
  "customer-addresses": "Địa chỉ khách hàng",
  "chat-conversations": "Trao đổi với khách",
  "design-quote-requests": "Yêu cầu báo giá theo dự án",
  "design-library": "Kho mẫu",
  "payment-installments": "Đợt thanh toán",
  "payment-receipts": "Phiếu thu",
  "payment-refunds": "Hoàn tiền",
  "sales-redelivery-fees": "Phí giao lại",
  "sales-address-change-fees": "Phụ phí đổi địa chỉ",
  "sales-tax-rate-periods": "Thuế suất GTGT",
  "payment-bank-transactions": "Giao dịch ngân hàng",
  einvoices: "Hoá đơn điện tử",
  "reporting-reports": "Báo cáo bán hàng",
  "reporting-finance": "Báo cáo tài chính",
  "payment-bank-ledger": "Sổ dòng tiền",
  "procurement-goods-receipts": "Phiếu nhập kho",
  "fulfillment-shipments": "Lô giao và chuyến xe",
  "fulfillment-load-plans": "Kế hoạch xếp xe",
  "warehouse-warehouses": "Danh mục kho",
  "warehouse-capacity": "Sức chứa kho",
  "sales-cost-sheets": "Giá vốn & khung giá",
  "sales-pricing-requests": "Yêu cầu xin giá",
  "production-pricing-routes": "Xác nhận đáp ứng",
  "sales-margin-policies": "Chính sách biên",
  "sales-plate-prices": "Bảng giá khuôn",
  "production-plate-sets": "Bộ khuôn",
  "reporting-margins": "Báo cáo biên",
  "sales-customer-history": "Lịch sử khách",
  "sales-customer-history-margins": "Biên theo khách",
  "catalog-standard-prices": "Giá chuẩn",
};
