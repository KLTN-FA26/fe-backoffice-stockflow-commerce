import { CUSTOMER_SKU_LIST_PARAMS } from "./customer-sku";

const ADMIN_BASE = "/admin";
const PORTAL_BASE = "/portal";
/** Đoạn cuối URL trang cấu hình in; breadcrumb của topbar đọc nhãn theo đoạn này. */
export const PRINT_CONFIG_SEGMENT = "print-config";
/** Đoạn URL `/products/<id>/variants/<variantId>` — breadcrumb nhận ra trang biến thể. */
export const VARIANTS_SEGMENT = "variants";

export const APP_ROUTES = {
  home: "/",
  login: "/login",
  /** Tự đổi mật khẩu — mọi nhân viên; tài khoản còn mật khẩu tạm bị buộc vào đây (BE PASSWORD_CHANGE_REQUIRED). */
  changePassword: "/change-password",
} as const;

const WAREHOUSE_MAP_ROOT = `${ADMIN_BASE}/warehouse-map`;

const workspacePage = (prefix: string, path?: string) =>
  `${WAREHOUSE_MAP_ROOT}/${encodeURIComponent(prefix)}${path ? `/${path}` : ""}`;

const id = (value: string) => encodeURIComponent(value);

/** The cost entry of a pricing request: a page of that request, though its address stands under the cost sheets. */
const PRICING_COSTS_ROOT = `${ADMIN_BASE}/cost-sheets/pricing-requests`;

/** Where the confirm screen starts from (HOP-DONG-API 18/12 §2.4): exactly one key, or none to pick a customer. */
export interface PricingRequestCreateSource {
  quoteRequestId?: string;
  fromQuoteId?: string;
  fromOrderId?: string;
  customerId?: string;
  amendsOrderId?: string;
  /** With `customerId`: the SKUs the reorder starts from (repeated `skus`, HOP-DONG-API §2.4). */
  skus?: readonly string[];
  /** Cartons already typed for each of `skus`, in the same order: the form's own starting figures, not the BE's. */
  cartons?: readonly number[];
}

/**
 * Đoạn đường dẫn sau `/admin/warehouse-map/{prefix}` của các trang làm việc theo một kho (spec 2026-11-22 §5.4).
 * Màn vận hành nằm trong route group `(operations)` — URL không có đoạn group.
 */
export const WORKSPACE_PATHS = {
  slotting: "slotting",
  /** Danh sách vị trí (bin + khu vực có mã) của kho — tra mã, xem hàng và thùng trong vị trí (docs 06, 20 §4.1). */
  locations: "locations",
  /** Trang chi tiết một vị trí (bin / khu có mã): thông số, tem, hàng và thùng đang nằm trong đó. */
  locationDetail: (code: string) => `locations/${id(code)}`,
  /** Nhận hàng (docs 03): phiếu nhận của kho — chi tiết theo loại phiếu (Đơn sản xuất / hàng hoàn). */
  receiving: "receiving",
  receivingReceipt: (receiptId: string) => `receiving/${id(receiptId)}`,
  receivingReturn: (receiptId: string) => `receiving/returns/${id(receiptId)}`,
  putaway: "putaway",
  putawayTask: (taskId: string) => `putaway/${id(taskId)}`,
  /** Thùng kế tiếp sau khi cất xong một thùng, mang theo ô kệ vừa dùng (`?bin=`) để gợi ý dùng lại một chạm. */
  putawayTaskWithBin: (taskId: string, binCode: string) =>
    `putaway/${id(taskId)}?bin=${encodeURIComponent(binCode)}`,
  myTrip: "putaway/trip",
  trip: (tripId: string) => `putaway/trips/${id(tripId)}`,
  picking: "picking",
  pickingTask: (taskId: string) => `picking/${id(taskId)}`,
  packing: "packing",
  packingTask: (taskId: string) => `packing/${id(taskId)}`,
  putBacks: "put-backs",
  moves: "moves",
  moveCreate: "moves/create",
  cycleCounts: "cycle-counts",
  /** Tồn kho theo SKU của kho — cùng màn Tổng quan tồn kho, số tồn chỉ của kho này. */
  stock: "stock",
  stockItem: (itemId: string) => `stock/${id(itemId)}`,
  /** Thùng hàng (LPN) của kho — cùng màn tra cứu thùng, chỉ thùng của kho này (docs 20 §4.1). */
  cartons: "cartons",
  cartonDetail: (lpn: string) => `cartons/${id(lpn)}`,
  cycleCount: (countId: string) => `cycle-counts/${id(countId)}`,
} as const;

/**
 * The parts of an order's page other places link to (`/admin/orders/{id}#payment`), by the id of the section itself. Which
 * tab each one is in: `features/order/detail-tabs.ts`.
 */
export const ORDER_SECTIONS = {
  contract: "contract",
  payment: "payment",
  deliveryFailures: "delivery-failures",
  shortfalls: "shortfall-cards",
  /** Why the order was cancelled and what was agreed about its money. */
  cancellation: "cancellation",
  /** The customer's request to cancel, before anyone has answered it. */
  cancellationRequest: "cancellation-request",
} as const;

/**
 * The parts of a customer's page other places link to, by the id of the part itself. Which tab each one is in:
 * `features/customer/detail-tabs.ts`.
 */
export const CUSTOMER_SECTIONS = {
  creditProfile: "credit-profile",
  legalProfile: "legal-profile",
  paymentSchedule: "payment-schedule",
} as const;

export const ADMIN_ROUTES = {
  home: ADMIN_BASE,
  customers: {
    create: `${ADMIN_BASE}/customers/create`,
    detail: (id: string) => `${ADMIN_BASE}/customers/${id}`,
    /**
     * Mở thẳng hộp nhập thông tin pháp lý; `returnTo` (đường dẫn admin) cho link "Quay lại hợp đồng" (BO-UX-30).
     */
    legalProfile: (id: string, returnTo?: string) =>
      `${ADMIN_BASE}/customers/${id}?legalProfile=edit${returnTo ? `&returnTo=${encodeURIComponent(returnTo)}` : ""}#${CUSTOMER_SECTIONS.legalProfile}`,
    list: `${ADMIN_BASE}/customers`,
    /** The customers one Sale looks after (`salesOwnerId` of the list, BR-S11). */
    ofSales: (userId: string) =>
      `${ADMIN_BASE}/customers?salesOwnerId=${encodeURIComponent(userId)}`,
    /** The customer's page opened on one of its tabs (`CUSTOMER_TABS` in `features/customer/detail-tabs.ts`). */
    tab: (id: string, tab: string) => `${ADMIN_BASE}/customers/${id}?tab=${tab}`,
    /** The payment schedule new contracts of this customer start from: where the Accountant approves it. */
    paymentSchedule: (id: string) =>
      `${ADMIN_BASE}/customers/${id}#${CUSTOMER_SECTIONS.paymentSchedule}`,
    /**
     * Mở thẳng hộp cấp / sửa hạn mức công nợ (AUTH-6). `creditReturnTo` (đường dẫn admin, ví dụ hàng đợi duyệt công
     * nợ) cho link quay lại; tên riêng để không bật câu "đến từ hợp đồng" của thẻ pháp lý.
     */
    creditProfile: (id: string, returnTo?: string) =>
      `${ADMIN_BASE}/customers/${id}?creditProfile=edit${returnTo ? `&creditReturnTo=${encodeURIComponent(returnTo)}` : ""}#${CUSTOMER_SECTIONS.creditProfile}`,
  },
  /** Hộp thư chat của Sale (WF-02 pha E2). */
  chat: {
    list: `${ADMIN_BASE}/chat`,
    detail: (id: string) => `${ADMIN_BASE}/chat/${id}`,
    /** The inbox opened on one customer's conversation. */
    ofCustomer: (customerId: string) =>
      `${ADMIN_BASE}/chat?customerId=${encodeURIComponent(customerId)}`,
    /** Câu trả lời mẫu của Sale (CRUD). */
    canned: `${ADMIN_BASE}/chat/canned-responses`,
    /** Báo cáo theo Sale: phản hồi đầu, giải quyết, CSAT (người giám sát). */
    agentsReport: `${ADMIN_BASE}/chat/reports/agents`,
    /** CHAT-HOP-DONG D4: câu hỏi nội bộ — trang của người được hỏi (chỉ câu hỏi, không có hội thoại). */
    requests: {
      list: `${ADMIN_BASE}/chat/requests`,
      detail: (id: string) => `${ADMIN_BASE}/chat/requests/${encodeURIComponent(id)}`,
    },
  },
  quotes: {
    // No create screen: a quote is drawn from a costed pricing request ("Lập báo giá" on its detail, HOP-DONG-API
    // 18/12 §6.1); "Xin giá" opens `pricingRequests.create` (§6.8).
    detail: (id: string) => `${ADMIN_BASE}/quotes/${id}`,
    edit: (id: string) => `${ADMIN_BASE}/quotes/${id}/edit`,
    list: `${ADMIN_BASE}/quotes`,
    byCustomer: (customerId: string) =>
      `${ADMIN_BASE}/quotes?customerId=${encodeURIComponent(customerId)}`,
  },
  permissions: `${ADMIN_BASE}/permissions`,
  /**
   * Duyệt thiết kế của khách (WF-02 BO-3). Hàng đợi gửi lẻ đã bỏ (01/12/2026, docs 12 BR-19): `reviewQueue` chỉ còn là
   * tiền tố của trang chi tiết thiết kế và link thông báo cũ của BE — trang này chuyển về danh sách vòng duyệt.
   */
  designs: {
    reviewQueue: `${ADMIN_BASE}/designs/review-queue`,
    detail: (id: string) => `${ADMIN_BASE}/designs/review-queue/${encodeURIComponent(id)}`,
  },
  /** Cấu hình in: tra quy cách + ngoại lệ theo quy cách (FE-02 §B3, §B5); `?sku=` trên URL. */
  printRules: `${ADMIN_BASE}/print-rules`,
  /** Cấu hình in: loại sản phẩm in và mẫu chưa có loại (FE-02 §B2). */
  printProductTypes: `${ADMIN_BASE}/print-product-types`,
  /** Cấu hình in: chất liệu in — dữ liệu, không viết cứng (chốt 2026-12-20). */
  printMaterials: `${ADMIN_BASE}/print-materials`,
  /** Kho mẫu của studio (docs 12 §4.13); `?kind=` chọn tab. Mẫu chữ và mẫu ghép có màn soạn riêng. */
  designLibrary: {
    list: `${ADMIN_BASE}/design-library`,
    texts: `${ADMIN_BASE}/design-library?kind=TEXT`,
    textCreate: `${ADMIN_BASE}/design-library/texts/new`,
    textDetail: (id: string) => `${ADMIN_BASE}/design-library/texts/${encodeURIComponent(id)}`,
    samples: `${ADMIN_BASE}/design-library?kind=SAMPLE`,
    sampleCreate: `${ADMIN_BASE}/design-library/samples/new`,
    sampleCopy: (id: string) =>
      `${ADMIN_BASE}/design-library/samples/new?from=${encodeURIComponent(id)}`,
    sampleDetail: (id: string) => `${ADMIN_BASE}/design-library/samples/${encodeURIComponent(id)}`,
  },
  /** Lịch sử cấu hình in (FE-02 §B4). */
  printHistory: `${ADMIN_BASE}/print-history`,
  /** Cấu hình in: cách in (FE-02 §B1, route BE khai `/admin/print-methods`). */
  printMethods: {
    list: `${ADMIN_BASE}/print-methods`,
    create: `${ADMIN_BASE}/print-methods/new`,
    detail: (id: string) => `${ADMIN_BASE}/print-methods/${encodeURIComponent(id)}`,
  },
  /**
   * Hàng đợi Nhân viên Sale xem trước bản khách gửi (FE-02 §B6) — link hộp thư BE `/admin/design-sales-reviews/{roundId}`.
   * Sale chuyển duyệt thì bản sang vòng duyệt kỹ thuật của Điều phối (`designReviewRounds`).
   */
  designSalesReviews: {
    list: `${ADMIN_BASE}/design-sales-reviews`,
    detail: (id: string) => `${ADMIN_BASE}/design-sales-reviews/${encodeURIComponent(id)}`,
  },
  /** Vòng duyệt cả bộ của dự án (BO-4) — link thông báo BE `/admin/design-review-rounds/{roundId}`. */
  designReviewRounds: {
    list: `${ADMIN_BASE}/design-review-rounds`,
    detail: (id: string) => `${ADMIN_BASE}/design-review-rounds/${encodeURIComponent(id)}`,
  },
  /**
   * Hộp yêu cầu báo giá thiết kế (BO-5) — chỉ còn yêu cầu theo dự án (BE PR #560); link thông báo BE. Route cũ của
   * hộp yêu cầu từng bản chỉ còn chuyển hướng về đây (thông báo in-app cũ).
   */
  designProjectQuoteRequests: {
    list: `${ADMIN_BASE}/design-project-quote-requests`,
    /** BE không có GET theo id → kèm `customer` để tải yêu cầu của khách rồi tìm theo id. */
    detail: (requestId: string, customerId: string) =>
      `${ADMIN_BASE}/design-project-quote-requests/${encodeURIComponent(requestId)}?customer=${encodeURIComponent(customerId)}`,
  },
  /** Quản lý tài khoản nhân viên — BE `UserManagementController` (PR #72, SCRUM-458). */
  users: {
    list: `${ADMIN_BASE}/users`,
    detail: (id: string) => `${ADMIN_BASE}/users/${encodeURIComponent(id)}`,
  },
  /** Hồ sơ hàng tồn — BE PR #119 `InventoryItemController` (`/api/v1/inventory/items`). */
  // Gộp với Tổng quan tồn kho (2026-12): danh sách SKU + chi tiết tồn ở `/admin/inventory`; `/admin/inventory-items`
  // chỉ còn chuyển hướng cho link cũ.
  inventoryItems: {
    list: `${ADMIN_BASE}/inventory`,
    detail: (id: string) => `${ADMIN_BASE}/inventory/${id}`,
    /** Tồn kho lọc sẵn theo mã SKU (khoá URL `itemSku` của lọc cột SKU) — khi chỉ có mã, chưa có id. */
    bySku: (sku: string) => `${ADMIN_BASE}/inventory?itemSku=${encodeURIComponent(sku)}`,
  },
  /**
   * Giá vốn & khung giá (C1, BE `CostSheetController` route `/admin/cost-sheets`; link hộp thư `COST`:
   * `/admin/cost-sheets` và `/admin/cost-sheets/{costSheetId}`).
   */
  costSheets: {
    list: `${ADMIN_BASE}/cost-sheets`,
    /** The list filtered by a SKU (`useCostSheetFilters` reads `?sku=`). */
    ofSku: (sku: string) => `${ADMIN_BASE}/cost-sheets?sku=${encodeURIComponent(sku)}`,
    detail: (id: string) => `${ADMIN_BASE}/cost-sheets/${encodeURIComponent(id)}`,
  },
  /**
   * Yêu cầu xin giá (HOP-DONG-API 18/12; route resource BE `/sales/pricing-requests`, link hộp thư
   * `/sales/pricing-requests/{id}`). `create` mở màn "Chốt yêu cầu": từ yêu cầu báo giá của khách (`quoteRequestId`),
   * báo giá lại (`fromQuoteId` / `fromOrderId`) hoặc đặt lại SKU sẵn có của khách (`customerId`). `costs` là màn nhập giá
   * vốn của Kế toán (feature `cost-sheet`, chỉ link tới).
   */
  pricingRequests: {
    list: `${ADMIN_BASE}/sales/pricing-requests`,
    /** The list on what waits for a cost, the Accountant's queue (`?step=`, as the home page's row opens it). */
    awaitingCost: `${ADMIN_BASE}/sales/pricing-requests?step=COSTING`,
    detail: (pricingRequestId: string) =>
      `${ADMIN_BASE}/sales/pricing-requests/${id(pricingRequestId)}`,
    create: (source: PricingRequestCreateSource = {}) => {
      const params = new URLSearchParams();
      for (const [key, value] of Object.entries(source)) {
        if (typeof value === "string" && value) params.set(key, value);
        else if (Array.isArray(value)) for (const item of value) params.append(key, String(item));
      }
      const query = params.toString();
      return `${ADMIN_BASE}/sales/pricing-requests/new${query ? `?${query}` : ""}`;
    },
    revise: (pricingRequestId: string) =>
      `${ADMIN_BASE}/sales/pricing-requests/${id(pricingRequestId)}/revision`,
    costsRoot: PRICING_COSTS_ROOT,
    costs: (pricingRequestId: string) => `${PRICING_COSTS_ROOT}/${id(pricingRequestId)}`,
  },
  /** Điều phối xác nhận đáp ứng (route resource BE `/production/pricing-routes`, tên giữ): hàng chờ + màn xác nhận. */
  pricingRoutes: {
    list: `${ADMIN_BASE}/production/pricing-routes`,
    detail: (pricingRequestId: string) =>
      `${ADMIN_BASE}/production/pricing-routes/${id(pricingRequestId)}`,
  },
  /** Chính sách biên (C3, BE `MarginPolicyController` route `/admin/margin-policy`) — thay "Cài đặt giá". */
  marginPolicy: `${ADMIN_BASE}/margin-policy`,
  /** Bảng giá khuôn (BE route resource `sales-plate-prices` → `/admin/plate-prices`). */
  platePrices: `${ADMIN_BASE}/plate-prices`,
  /**
   * Bộ khuôn (C10, BE `PlateSetsResourceDeclaration` route `/admin/plate-sets`; link hộp thư `PLATE`:
   * `/admin/plate-sets` và `/admin/plate-sets/{plateSetId}`).
   */
  plateSets: {
    list: `${ADMIN_BASE}/plate-sets`,
    /** The list filtered by a SKU (`usePlateSetListState` reads `?sku=`). */
    ofSku: (sku: string) => `${ADMIN_BASE}/plate-sets?sku=${encodeURIComponent(sku)}`,
    detail: (id: string) => `${ADMIN_BASE}/plate-sets/${encodeURIComponent(id)}`,
  },
  /** Giá chuẩn theo quy cách — BE `StandardPriceController` (route khai báo `/catalog/standard-prices`). */
  standardPrices: {
    list: `${ADMIN_BASE}/standard-prices`,
  },
  products: {
    create: `${ADMIN_BASE}/products/create`,
    detail: (id: string) => `${ADMIN_BASE}/products/${id}`,
    edit: (id: string) => `${ADMIN_BASE}/products/${id}/edit`,
    list: `${ADMIN_BASE}/products`,
    /** Danh sách sản phẩm đã tìm sẵn theo mã (ô tìm của danh sách đọc `productQ` trên URL). */
    search: (q: string) => `${ADMIN_BASE}/products?productQ=${encodeURIComponent(q)}`,
    /** Trang chi tiết một biến thể (quy cách / SKU riêng). */
    variant: (productId: string, variantId: string) =>
      `${ADMIN_BASE}/products/${productId}/${VARIANTS_SEGMENT}/${variantId}`,
    /** Cấu hình in (model 3D) của một biến thể — chỉ sản phẩm tuỳ chỉnh; module 12. */
    printConfig: (productId: string, variantId: string) =>
      `${ADMIN_BASE}/products/${productId}/${VARIANTS_SEGMENT}/${variantId}/${PRINT_CONFIG_SEGMENT}`,
  },
  orders: {
    // Đơn công nợ vượt hạn mức chờ duyệt (SCRUM-427) — segment tĩnh, ưu tiên hơn [id]
    creditHolds: `${ADMIN_BASE}/orders/credit-holds`,
    cancellationRequests: `${ADMIN_BASE}/orders/cancellation-requests`,
    /** Hồ sơ giao thất bại chờ Sale quyết (WF-05 GH-1, BE `GET /orders/delivery-failures`). */
    deliveryFailures: `${ADMIN_BASE}/orders/delivery-failures`,
    /** Thẻ "Giao thiếu N thùng" chờ Sale thực hiện (P7, docs 17 §4.16; BE `GET /orders/shortfall-cards`). */
    shortfallCards: `${ADMIN_BASE}/orders/shortfall-cards`,
    /** Đợt giao đủ hàng, chờ xuất kho (soát luồng L7, BE `GET /orders/releasable-batches`) — hàng việc của Quản lý kho. */
    releasableBatches: `${ADMIN_BASE}/orders/releasable-batches`,
    detail: (id: string) => `${ADMIN_BASE}/orders/${id}`,
    /** Khối "Hợp đồng" trong chi tiết đơn (WF-02 pha B). */
    contract: (id: string) => `${ADMIN_BASE}/orders/${id}#${ORDER_SECTIONS.contract}`,
    /** The order's installments (docs 15 §5.2): where every money screen's order number leads. `query` without the "?". */
    payment: (id: string, query = "") =>
      `${ADMIN_BASE}/orders/${id}${query ? `?${query}` : ""}#${ORDER_SECTIONS.payment}`,
    /** Thẻ "Yêu cầu huỷ của khách" trên chi tiết đơn (hàng đợi yêu cầu huỷ mở thẳng tới đây — BO-UX-34). */
    cancellationRequest: (id: string) =>
      `${ADMIN_BASE}/orders/${id}#${ORDER_SECTIONS.cancellationRequest}`,
    /** Tab "Giao hàng" của chi tiết đơn — khối lịch giao, nơi Sale dời cửa sổ giao (link từ lý do chặn bàn giao). */
    deliverySchedule: (id: string) => `${ADMIN_BASE}/orders/${id}?tab=delivery`,
    /** Khối "Lô hàng hoàn về" của chi tiết đơn (D58 §2.G: link từ task giao lại). */
    deliveryFailureCases: (id: string) =>
      `${ADMIN_BASE}/orders/${id}#${ORDER_SECTIONS.deliveryFailures}`,
    /** Khối thẻ "Giao thiếu" của chi tiết đơn (docs 17 §4.16). */
    shortfallCardsOf: (id: string) => `${ADMIN_BASE}/orders/${id}#${ORDER_SECTIONS.shortfalls}`,
    list: `${ADMIN_BASE}/orders`,
    ofCustomer: (customerId: string) =>
      `${ADMIN_BASE}/orders?customer=${encodeURIComponent(customerId)}`,
  },
  receipts: {
    detail: (id: string) => `${ADMIN_BASE}/receipts/${id}`,
    list: `${ADMIN_BASE}/receipts`,
    /** Danh sách phiếu với hộp "Lập phiếu nhập" mở sẵn, đã chọn Đơn sản xuất này (từ chi tiết Đơn sản xuất). */
    createFor: (productionOrderId: string) =>
      `${ADMIN_BASE}/receipts?createFor=${encodeURIComponent(productionOrderId)}`,
  },
  /** Cất hàng (docs 05) — màn nằm trong tab theo kho (`WORKSPACE_PATHS`); chỉ còn route cũ cho phiếu thiếu mã kho. */
  putaway: {
    /** Nhiệm vụ cất của một phiếu — route cũ mang kho của phiếu, trang chuyển hướng đưa vào tab theo kho. */
    byReceipt: (warehouseId: string, receiptId: string) =>
      `${ADMIN_BASE}/putaway?warehouse=${encodeURIComponent(warehouseId)}&receipt=${encodeURIComponent(receiptId)}`,
  },
  /** Từ điển thuộc tính (BE PR #113) — thay màn "Thuộc tính biến thể" dựng từ dữ liệu mẫu. */
  attributes: `${ADMIN_BASE}/attributes`,
  /** Quy cách (biến thể) của mọi sản phẩm — BE `GET /variants` (plan 2026-12-02 §5.2.1). */
  variants: `${ADMIN_BASE}/variants`,
  /** Chi tiết một quy cách — trang con của "Quy cách"; id sản phẩm đọc qua BE `GET /variants/{id}`. */
  variant: (variantId: string) => `${ADMIN_BASE}/variants/${variantId}`,
  /** SKU riêng của khách (docs 01 §4.8, chốt lại 2026-12-28) — BE `GET /customer-skus/listing`. */
  customerSkus: {
    list: `${ADMIN_BASE}/customer-skus`,
    detail: (id: string) => `${ADMIN_BASE}/customer-skus/${id}`,
    ofProduct: (productId: string) =>
      `${ADMIN_BASE}/customer-skus?${CUSTOMER_SKU_LIST_PARAMS.productId}=${encodeURIComponent(productId)}`,
  },
  /** Thương hiệu — BE `ProductTaxonomyController` (gate product-products). */
  taxonomy: {
    list: `${ADMIN_BASE}/taxonomy`,
  },
  /** Lô giao chờ xuất / đã giao (BE `ShipmentController`, PR #137). */
  shipments: {
    list: `${ADMIN_BASE}/shipments`,
    detail: (id: string) => `${ADMIN_BASE}/shipments/${id}`,
  },
  /** Chuyến xe: phân xe & tài xế, bộ chứng từ, bàn giao (BE `DispatchController`, docs 09 §4.2, XR-2). */
  loads: {
    list: `${ADMIN_BASE}/loads`,
    detail: (id: string) => `${ADMIN_BASE}/loads/${id}`,
    manifest: (id: string) => `${ADMIN_BASE}/loads/${id}/manifest`,
  },
  /** Danh mục kho — BE `WarehouseController` (resource `warehouse-warehouses`, docs 06 §4.1 bước 1). */
  warehouses: {
    // Khai báo kho mới là modal trên trang này (không có route riêng)
    list: `${ADMIN_BASE}/warehouses`,
  },
  /**
   * Tab "Kho" (module 06 + màn vận hành theo kho) — `root` là bước chọn kho; trang làm việc theo một kho nằm dưới prefix
   * kho (duy nhất, không đổi — BR-10 / BR-13). Tiền tố `/admin/warehouse-map` = route BE khai báo cho
   * resource `warehouse-locations` (`LayoutController`).
   */
  warehouseMap: {
    root: WAREHOUSE_MAP_ROOT,
    /** Trang của một kho trong tab: `path` là đoạn sau prefix (xem `WORKSPACE_PATHS`), bỏ trống = bản đồ. */
    page: workspacePage,
    of: (prefix: string) => workspacePage(prefix),
    slotting: (prefix: string) => workspacePage(prefix, WORKSPACE_PATHS.slotting),
    /** Bản đồ mở sẵn một kệ / khu vực (`?selected=` của `useMapUrlState`). */
    /** Màn Lấy hàng của kho với hộp "Tạo nhiệm vụ lấy hàng" mở sẵn, đã chọn đơn này (`?create=`). */
    pickingCreate: (prefix: string, orderId: string) =>
      `${workspacePage(prefix, WORKSPACE_PATHS.picking)}?create=${encodeURIComponent(orderId)}`,
    /** Màn Cất hàng của kho, lọc sẵn nhiệm vụ của một phiếu nhập (docs 05 §4.2 "theo phiếu"). */
    putawayForReceipt: (prefix: string, receiptId: string) =>
      `${workspacePage(prefix, WORKSPACE_PATHS.putaway)}?receipt=${encodeURIComponent(receiptId)}`,
    place: (prefix: string, placeId: string) =>
      `${workspacePage(prefix)}?selected=${encodeURIComponent(placeId)}`,
  },
  /**
   * Bảng sức chứa kho (docs 06 §4.6, BE `WarehouseCapacityController`): danh sách mọi kho, chi tiết theo prefix kho
   * (duy nhất, không đổi — BR-10 / BR-13) để breadcrumb đọc được mã kho thay vì UUID.
   */
  warehouseCapacity: {
    list: `${ADMIN_BASE}/warehouse-capacity`,
    detail: (prefix: string) => `${ADMIN_BASE}/warehouse-capacity/${encodeURIComponent(prefix)}`,
  },
  /** Xưởng in của từng kho (ADR-0023) — BE `WorkshopController` (`/workshops`). */
  workshops: `${ADMIN_BASE}/workshops`,
  /**
   * Đơn sản xuất (docs 17 §4.3, §5.3) — BE `ProductionOrderController`. Lập chỉ từ đợt giao còn thiếu (BR-05) nên
   * không có form trắng: `create` chỉ còn là link cũ, chuyển sang tab "Cần lập" của lịch (`productionScheduleDrawUp`).
   */
  productionOrders: {
    list: `${ADMIN_BASE}/production-orders`,
    /** Danh sách lọc theo xưởng (`useProductionOrderListState`) — gồm cả đơn đã kết thúc. */
    ofWorkshop: (workshopId: string) =>
      `${ADMIN_BASE}/production-orders?workshopId=${encodeURIComponent(workshopId)}`,
    create: `${ADMIN_BASE}/production-orders/create`,
    detail: (id: string) => `${ADMIN_BASE}/production-orders/${encodeURIComponent(id)}`,
    /** Chi tiết mở thẳng tab "Vòng mẫu in" (`DetailTabs`, `?tab=samples`). */
    samples: (id: string) =>
      `${ADMIN_BASE}/production-orders/${encodeURIComponent(id)}?tab=samples`,
    /** "Việc mẫu in" của Điều phối sản xuất (D137) — BE `GET /production-orders/sample-queue`. */
    sampleQueue: `${ADMIN_BASE}/production-orders/sample-queue`,
  },
  /**
   * Link cũ của Lịch sản xuất (docs 17 §4.12) — nay là các tab của trang Đơn sản xuất; trang này chỉ chuyển hướng sang
   * `productionOrders.list` giữ nguyên query.
   */
  productionSchedule: `${ADMIN_BASE}/production-schedule`,
  /** Tab "Cần lập đơn sản xuất" — nơi duy nhất bắt đầu lập (docs 17 §4.3 bước 6). `tab` = `useScheduleTab`. */
  productionScheduleDrawUp: `${ADMIN_BASE}/production-orders?tab=batches`,
  /**
   * Như trên nhưng từ một đơn bán: lịch mở thẳng hộp "Lập Đơn sản xuất" của đợt còn thiếu của đơn đó (đợt `drawBatch` nếu
   * có, không thì đợt duy nhất còn thiếu) — không bắt chọn lại ở danh sách.
   */
  productionScheduleDrawUpFor: (salesOrderId: string, batchSeq?: number) =>
    `${ADMIN_BASE}/production-orders?tab=batches&drawOrder=${encodeURIComponent(salesOrderId)}${
      batchSeq === undefined ? "" : `&drawBatch=${batchSeq}`
    }`,
  /**
   * Trang Đơn sản xuất mở sẵn hộp lập đơn cho phần giao bù của một thẻ giao thiếu (docs 17 §4.16; BE `POST
   * /production-orders/make-ups`). Đi từ thẻ trên chi tiết đơn bán, nơi thông báo "cần lập đơn giao bù" dẫn tới.
   */
  productionMakeUpFor: (cardId: string, salesOrderId: string) =>
    `${ADMIN_BASE}/production-orders?makeUp=${encodeURIComponent(cardId)}&makeUpOrder=${encodeURIComponent(salesOrderId)}`,
  /** Danh mục loại xe (container, xe tải, bán tải) — BE `VehicleTypeController`, PR #153. */
  vehicleTypes: `${ADMIN_BASE}/vehicle-types`,
  /** Xe của công ty theo kho (docs 09 BR-48, XR-1) — BE `VehicleController`. */
  vehicles: `${ADMIN_BASE}/vehicles`,
  /** Hồ sơ tài xế theo kho (docs 09 §3 `DriverProfile`) — BE `DriverController`. */
  drivers: `${ADMIN_BASE}/drivers`,
  /** Kế hoạch xếp xe (SCRUM-287 PR F4): danh sách, lập mới, chi tiết — BE `LoadPlanController`, PR #161. */
  loadPlans: {
    list: `${ADMIN_BASE}/load-plans`,
    create: `${ADMIN_BASE}/load-plans/create`,
    /** Màn lập mới điền sẵn kho + lô giao (`?warehouse=&shipment=`, đọc ở `useCreatePlanForm`). */
    createFor: (warehouseId: string, shipmentId: string) =>
      `${ADMIN_BASE}/load-plans/create?warehouse=${encodeURIComponent(warehouseId)}&shipment=${encodeURIComponent(shipmentId)}`,
    detail: (id: string) => `${ADMIN_BASE}/load-plans/${id}`,
    /** Phiếu xếp hàng in được của một xe (SCRUM-287 PR F6). */
    print: (id: string, seq: number) => `${ADMIN_BASE}/load-plans/${id}/vehicles/${seq}/print`,
  },
  /** "Ước tính thử" từ file Excel EasyCargo (SCRUM-474 TRIAL-FLOW, LP2-9): chạy thử, không lưu — BE `POST /fulfillment/load-estimates/trial`. */
  loadEstimateTrial: `${ADMIN_BASE}/load-estimates/trial`,
  /** "Tiến độ đơn của khách" — BE `GET /production-progress` (HOP-DONG-API-1 §C-G, §E6). */
  orderProgress: `${ADMIN_BASE}/order-progress`,
  /** Báo cáo kho — Xuất–nhập–tồn (BE `GET /reports/stock-summary`, §E9). */
  reports: {
    stockSummary: `${ADMIN_BASE}/reports/stock-summary`,
    /** Tổng quan tài chính (BE `GET /reports/finance/overview`, quyền `reporting-finance`). */
    finance: `${ADMIN_BASE}/reports/finance`,
    /** Danh sách đợt đứng sau một con số của màn tài chính (`?set=&customerId=&contractId=`). */
    financeInstallments: `${ADMIN_BASE}/reports/finance/installments`,
    /** Chi thuê xe: các chuyến đã bàn giao trong kỳ (`?from=&to=`). */
    financeVehicleCosts: `${ADMIN_BASE}/reports/finance/vehicle-costs`,
    /** Thanh toán theo hợp đồng: hợp đồng ký trong kỳ, đã thanh toán / còn nợ. */
    contractPayments: `${ADMIN_BASE}/reports/contract-payments`,
    /** Báo cáo biên (C12, BE `MarginReportController` route `/reports/margins`, quyền `reporting-margins`). */
    margins: `${ADMIN_BASE}/reports/margins`,
  },
  /** Tham số vận chuyển: công tắc ghép đơn (VC-13). */
  freightSettings: `${ADMIN_BASE}/freight-settings`,
  /** Truy xuất lô (BE `GET /inventory/lots`, `/inventory/lots/{id}`, §E10). */
  lots: {
    list: `${ADMIN_BASE}/inventory/lots`,
    detail: (id: string) => `${ADMIN_BASE}/inventory/lots/${id}`,
    /** Truy xuất lô lọc sẵn theo số lô (+ SKU) — tham số BE `lotNumber`, `sku` (`useLotTraceFilters`). */
    byNumber: (lotNumber: string, sku?: string) =>
      `${ADMIN_BASE}/inventory/lots?lotNumber=${encodeURIComponent(lotNumber)}${
        sku ? `&sku=${encodeURIComponent(sku)}` : ""
      }`,
  },
  /** Hàng chờ duyệt lịch thanh toán mặc định của khách (BE `GET /customers/payment-schedules`, §E4). */
  paymentSchedules: `${ADMIN_BASE}/payment/payment-schedules`,
  /** The queue on its tab "Chờ duyệt": what waits for accounting. */
  paymentSchedulesAwaiting: `${ADMIN_BASE}/payment/payment-schedules?awaitingApproval=true`,
} as const;

/** Portal khách hàng B2B (Mode B) — tách khỏi back-office, cùng phiên đăng nhập BFF. */
export const PORTAL_ROUTES = {
  home: PORTAL_BASE,
  /** Trang kích hoạt từ email mời — BE `PORTAL_ACTIVATION_URL`, token nằm ở `#token=`. */
  activate: `${PORTAL_BASE}/activate`,
  orders: {
    list: `${PORTAL_BASE}/orders`,
    detail: (id: string) => `${PORTAL_BASE}/orders/${id}`,
  },
} as const;
