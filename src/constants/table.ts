export const PAGE_SIZE = {
  masterData: 200,
  sm: 10,
  md: 15,
  lg: 25,
  xl: 50,
} as const;

/** Cột danh sách phiếu nhận — chỉ field có trong BE `GoodsReceiptRowResponse` (PR #62). */
export const RECEIPT_COLUMNS = {
  CARTONS: "cartons",
  CONFIRMED_AT: "confirmedAt",
  DELIVERY_NOTE: "deliveryNote",
  NUMBER: "number",
  PRODUCTION_ORDER: "productionOrder",
  RECEIPT_TYPE: "receiptType",
  RECEIVED_AT: "receivedAt",
  STATUS: "status",
} as const;

/** Cột danh sách task xuất kho — chỉ field có trong BE `FulfillmentTaskResponse`. */
export const FULFILLMENT_COLUMNS = {
  ACTIONS: "actions",
  ASSIGNED_AT: "assignedAt",
  ASSIGNEE: "assignee",
  ORDER: "order",
  PACK_STATUS: "packStatus",
  PACKED_AT: "packedAt",
  PICK_STATUS: "pickStatus",
  PICKED_AT: "pickedAt",
  STARTED_AT: "startedAt",
  TASK: "task",
} as const;

export const PRODUCT_COLUMNS = {
  ACTIONS: "actions",
  NAME: "name",
  PRODUCT_ID: "productId",
  SKU_COUNT: "skuCount",
  STATUS: "status",
  TYPE: "type",
} as const;

export const SKU_COLUMNS = {
  ACTIONS: "actions",
  BARCODE: "barcode",
  COST: "cost",
  PRODUCT: "product",
  PRODUCT_ID: "productId",
  SKU_ID: "skuId",
  STATUS: "status",
  STOCK_AVAILABLE: "stockAvailable",
  STOCK_ON_HAND: "stockOnHand",
  UOM: "uom",
  VARIANT_LABEL: "variantLabel",
} as const;

/** Cột bảng thương hiệu (BE `BrandResponse`). */
export const TAXONOMY_BRAND_COLUMNS = {
  CODE: "code",
  LOGO: "logo",
  NAME: "name",
  SLUG: "slug",
  ACTIVE: "active",
} as const;

export const VARIANT_COLUMNS = {
  ATTRIBUTE_ID: "attributeId",
  NAME_EN: "nameEn",
  NAME_VI: "nameVi",
  VALUES: "values",
} as const;

/** Cột bảng danh sách quy cách của mọi sản phẩm (`/admin/variants`, BE `GET /variants`). */
export const VARIANT_LIST_COLUMNS = {
  SKU: "sku",
  NAME: "name",
  PRODUCT: "product",
  STATUS: "status",
  ACTIONS: "actions",
} as const;

/** Cột bảng SKU khách (`/admin/customer-skus`); key của cột sắp xếp được trùng tham số `sort` của BE. */
export const CUSTOMER_SKU_COLUMNS = {
  SKU: "sku",
  NAME: "name",
  CUSTOMER: "customer",
  STATUS: "status",
  PRODUCT: "productName",
  SOURCE: "sourceSku",
  CREATED_AT: "createdAt",
  ACTIONS: "actions",
} as const;

/** Cột bảng hồ sơ hàng tồn (BE PR #119 `InventoryItemResponse`). */
export const INVENTORY_ITEM_COLUMNS = {
  SKU: "sku",
  CUSTOMER: "ownerCustomer",
  ON_HAND: "onHand",
  AVAILABLE: "available",
  ATP: "atp",
  HELD: "held",
  BY_STATUS: "byStatus",
  WAREHOUSES: "warehouses",
  LOTS: "lots",
  LAST_MOVEMENT: "lastMovementAt",
  UOM: "unitOfMeasure",
  BARCODE: "barcode",
} as const;

/** Cột danh sách chuyến xe (BE `LoadRowResponse`). */
export const LOAD_COLUMNS = {
  ACTIONS: "actions",
  PLAN: "plan",
  CODE: "code",
  DISPATCHED_AT: "dispatchedAt",
  ORDERS: "orders",
  PROGRESS: "progress",
  SHIPMENTS: "shipments",
  STATUS: "status",
  VEHICLE: "vehicle",
} as const;

/** Cột danh mục kho (BE `WarehouseResponse`). */
export const WAREHOUSE_COLUMNS = {
  ACTIONS: "actions",
  ADDRESS: "address",
  MAP_SIZE: "mapSize",
  NAME: "name",
  PREFIX: "prefix",
  STATUS: "status",
} as const;

/** Cột Bảng sức chứa kho — một dòng mỗi kho (BE `WarehouseCapacityBoard`, docs 06 §4.6 bước 3). */
export const WAREHOUSE_CAPACITY_COLUMNS = {
  ACTIONS: "actions",
  WAREHOUSE: "warehouse",
  CAPACITY: "capacity",
  OCCUPIED: "occupied",
  INCOMING: "incoming",
  PROJECTED_FREE: "projectedFree",
  PENDING: "pending",
  FREE_IF_ALL_APPROVED: "freeIfAllApproved",
  OUTGOING: "outgoing",
} as const;

/** Cột bảng zone / kệ / khu của một kho (BE `WarehouseCapacityGroup`, docs 06 §4.6 bước 4). */
export const CAPACITY_GROUP_COLUMNS = {
  NAME: "name",
  CAPACITY: "capacity",
  OCCUPIED: "occupied",
  FREE: "free",
  USAGE: "usage",
  BINS_WITHOUT_VOLUME: "binsWithoutVolume",
} as const;

/** Cột danh sách loại xe (BE `VehicleTypeResponse`). */
export const VEHICLE_TYPE_COLUMNS = {
  ACTIONS: "actions",
  AVAILABLE_COUNT: "availableCount",
  CODE: "code",
  DOOR: "door",
  GUSSET: "gusset",
  INNER_SIZE: "innerSize",
  KIND: "kind",
  NAME: "name",
  PAYLOAD: "payload",
  STATUS: "status",
} as const;

/** Cột danh sách xe (BE `VehicleResponse`, docs 09 BR-48). */
export const VEHICLE_COLUMNS = {
  ACTIONS: "actions",
  NOTE: "note",
  PLATE: "plate",
  STATUS: "status",
  UPDATED_AT: "updatedAt",
  VEHICLE_TYPE: "vehicleType",
  WAREHOUSE: "warehouse",
} as const;

/** Cột danh sách tài xế (BE `DriverResponse`, docs 09 §3). */
export const DRIVER_COLUMNS = {
  ACTIONS: "actions",
  LICENSE_CLASS: "licenseClass",
  NAME: "name",
  NOTE: "note",
  PHONE: "phone",
  STATUS: "status",
  UPDATED_AT: "updatedAt",
  WAREHOUSE: "warehouse",
} as const;

/** Cột xưởng in của kho (BE `WorkshopResponse`, ADR-0023) và số thùng đang làm (BE `WorkshopProgress`). */
export const WORKSHOP_COLUMNS = {
  ACTIONS: "actions",
  AWAITING: "awaiting",
  CARTONS: "cartons",
  CODE: "code",
  DONE: "done",
  LEAD_DAYS: "leadDays",
  MANAGER: "manager",
  METHODS: "methods",
  NAME: "name",
  OPEN_ORDERS: "openOrders",
  REMAINING: "remaining",
  STATUS: "status",
  WAREHOUSE: "warehouse",
} as const;

/** Cột danh sách Đơn sản xuất (BE `ProductionOrderResponse`, docs 17 §4.3). */
export const PRODUCTION_ORDER_COLUMNS = {
  CARTONS: "cartons",
  CODE: "code",
  EXPECTED: "expected",
  NEED_BY: "needBy",
  SAMPLE: "sample",
  STATUS: "status",
  WAREHOUSE: "warehouse",
  WORKSHOP: "workshop",
} as const;

/** Cột lịch sản xuất (BE `ScheduledProductionOrder`, docs 17 §4.12 bước 47). */
export const PRODUCTION_SCHEDULE_COLUMNS = {
  ALERTS: "alerts",
  CARTONS: "cartons",
  CODE: "code",
  EXPECTED: "expected",
  NEED_BY: "needBy",
  ORDER: "order",
  STATUS: "status",
  WAREHOUSE: "warehouse",
  WINDOW: "window",
  WORKSHOP: "workshop",
} as const;

/** Cột danh sách cất hàng (BE `PutawayTaskResponse`, docs 05 §4.2). */
export const PUTAWAY_COLUMNS = {
  ACTION: "action",
  LOT: "lot",
  LPN: "lpn",
  QUANTITY: "quantity",
  SKU: "sku",
  SOURCE: "source",
  SOURCE_LOCATION: "sourceLocation",
  STATUS: "status",
} as const;

/** Cột bảng thùng trên xe của chuyến cất hàng (BE `PutawayTripResponse.Carton`, docs 05 §4.5). */
export const PUTAWAY_TRIP_CART_COLUMNS = {
  ACTION: "action",
  BIN: "bin",
  ITEM: "item",
  LPN: "lpn",
  STATUS: "status",
} as const;

/** Cột đợt giao còn thiếu (BE `ShortDeliveryBatch`, docs 17 §4.12 bước 47). */
export const SHORT_BATCH_COLUMNS = {
  ALERTS: "alerts",
  LINES: "lines",
  ORDER: "order",
  SHORT: "short",
  WAREHOUSE: "warehouse",
  WINDOW: "window",
} as const;

/** Cột danh sách kế hoạch xếp xe (BE `LoadPlans.PlanRow`). */
export const LOAD_PLAN_COLUMNS = {
  ACTIONS: "actions",
  CODE: "code",
  CREATED_AT: "createdAt",
  MODE: "mode",
  PACKAGES: "packages",
  SHIPMENTS: "shipments",
  STATUS: "status",
  UNPLACED: "unplaced",
  VEHICLES: "vehicles",
} as const;

/** Cột danh sách lô giao (BE `ShipmentRowResponse`). */
export const SHIPMENT_COLUMNS = {
  ACTIONS: "actions",
  CODE: "code",
  LOAD: "load",
  ORDER: "order",
  PACKAGES: "packages",
  READY_AT: "readyAt",
  STATUS: "status",
} as const;

/** Cột danh sách vị trí của một kho (layout BE `GET /warehouses/{id}/layout` + tồn theo vị trí, docs 06 / 20 §4.1). */
export const WAREHOUSE_LOCATION_COLUMNS = {
  ACTIONS: "actions",
  CAPACITY: "capacity",
  CODE: "code",
  KIND: "kind",
  LEVEL: "level",
  MAX_WEIGHT: "maxWeight",
  ON_HAND: "onHand",
  RESERVED: "reserved",
  SHELF: "shelf",
  SKUS: "skus",
  STATUS: "status",
  USES: "uses",
  ZONE: "zone",
} as const;

/** Cột màn Thùng hàng (LPN) — BE `StockPackageResponse` (docs 20 §4.1, BE #454). */
export const CARTON_LIST_COLUMNS = {
  ACTIONS: "actions",
  LOCATION: "location",
  LOT: "lot",
  LPN: "lpn",
  OPEN_TASK: "openTask",
  PRODUCT: "product",
  QTY: "qty",
  RECEIVED_AT: "receivedAt",
  RESERVED: "reserved",
  SOURCE: "source",
  STATUS: "status",
  STOCK_STATUS: "stockStatus",
  WAREHOUSE: "warehouse",
} as const;
