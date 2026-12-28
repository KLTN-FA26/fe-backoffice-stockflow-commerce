/**
 * Tên nhóm (tab) của sidebar back-office — chia theo nhóm chức năng và module của docs
 * (docs 00 §3 "Bản đồ module"). Nhóm Sản xuất, Kho, Thanh toán dùng nhãn của feature
 * (`PRODUCTION_LABELS.navGroup`, `UI_LABELS.warehouseMap.workspace.navGroup`, `PAYMENT_LABELS.navGroup`).
 */
export const NAV_GROUP_LABELS = {
  overview: "Tổng quan",
  /** Dữ liệu sản phẩm (docs 01): sản phẩm, thuộc tính, thương hiệu, hồ sơ hàng tồn (§4.7). */
  product: "Sản phẩm",
  /** Quản lý thiết kế (docs 12): duyệt thiết kế khách gửi, yêu cầu báo giá từ bản thiết kế (§4.8). */
  design: "Thiết kế",
  /** Quan hệ khách hàng — CRM (docs 16, 18): khách, Sale phụ trách khách, chat. */
  crm: "Khách hàng",
  /** Bán hàng (docs 13, 14): hợp đồng, bảng giá nội bộ, báo giá, đơn. */
  sales: "Bán hàng",
  /** Quản lý đơn hàng (docs 17): đơn, yêu cầu huỷ, giao thất bại, trả hàng. */
  order: "Đơn hàng",
  /** Nhập kho thành phẩm (docs 03): phiếu theo Đơn sản xuất và phiếu hàng hoàn. */
  receiving: "Nhập kho",
  /** Kiểm soát tồn (docs 20). */
  inventory: "Tồn kho",
  /** Giao hàng (docs 09): ước tính tải, kế hoạch xếp xe, chuyến. */
  shipping: "Vận chuyển",
  /** Người dùng và phân quyền (docs 00 §2.5). */
  system: "Hệ thống",
} as const;

/**
 * Nhãn mục menu mới hoặc đổi tên trong danh mục `NAV_GROUPS` (HOP-DONG-API-1 §E1). `home` thay "Tổng quan" — trang chủ
 * back-office là danh sách việc cần làm của người đăng nhập (cùng nhãn với `DASHBOARD_LABELS.title`).
 */
export const NAV_ITEM_LABELS = {
  home: "Việc của bạn",
  /** CHAT-HOP-DONG D4: câu hỏi nội bộ (người được hỏi trả lời ở đây, không đọc hội thoại). */
  chatRequests: "Câu hỏi nội bộ",
  orderProgress: "Tiến độ đơn của khách",
  stockSummary: "Xuất nhập tồn",
  /** Màn tài chính duyệt 05/12: tổng quan và thanh toán theo hợp đồng (Kế toán, Quản trị). */
  financeOverview: "Tổng quan tài chính",
  contractPayments: "Thanh toán theo hợp đồng",
  /** Sổ dòng tiền (duyệt 05/12): tài khoản ngân hàng công ty, số dư đầu / cuối kỳ, từng giao dịch SePay (Kế toán, Quản trị). */
  bankLedger: "Sổ dòng tiền",
  redeliveryFees: "Phí giao lại chờ nhập",
  addressSurcharges: "Phụ phí đổi địa chỉ chờ nhập",
  lotTrace: "Truy xuất lô",
  paymentScheduleQueue: "Lịch thanh toán chờ duyệt",
  /** Đợt báo giá theo giá vốn (BE PR #680): trang mới, nhãn menu. */
  costSheets: "Giá vốn & khung giá",
  /** Yêu cầu xin giá (18/12): Sale chốt, Điều phối xác nhận đáp ứng, Kế toán nhập giá vốn. */
  pricingRequests: "Yêu cầu xin giá",
  pricingRoutes: "Xác nhận đáp ứng",
  marginPolicy: "Chính sách biên",
  /** Bảng giá khuôn (23/12): QLKD đặt tiền một bản khuôn theo cách in. */
  platePrices: "Bảng giá khuôn",
  plateSets: "Bộ khuôn",
  marginReport: "Báo cáo biên",
  /** VC-13: công tắc ghép đơn trên xe. */
  // The page holds only the consolidation switch (BE #569): named for what it holds.
  freightSettings: "Ghép đơn trên xe",
} as const;

/** Trang giữ chỗ của đợt báo giá theo giá vốn — gói P3/P4/P5/P7 thay bằng trang thật. */
export const NAV_PLACEHOLDER_LABELS = {
  empty: "Chưa có dữ liệu",
} as const;

/**
 * Hồ sơ công việc — bố cục menu chọn theo quyền đặc trưng (QUYET-DINH B7, §E1), không theo tên vai trò. Khoá là tên
 * công việc; `all` = danh mục đầy đủ "Tất cả chức năng" (bố cục của `NAV_GROUPS`).
 */
export const WORK_PROFILE_LABELS = {
  sales: "Kinh doanh",
  "sales-lead": "Quản lý kinh doanh",
  finance: "Kế toán",
  warehouse: "Kho",
  all: "Tất cả chức năng",
} as const;

/**
 * Tên nhóm menu của các hồ sơ công việc (§E1). Trong một hồ sơ tên nhóm không được trùng (tên nhóm là key và id panel
 * của `SidebarNav`). `other` = nhóm cuối chứa mọi mục người dùng thấy được mà hồ sơ không liệt kê cũng không ẩn.
 */
export const WORK_PROFILE_GROUP_LABELS = {
  startDay: "Bắt đầu ngày",
  selling: "Bán hàng",
  // sales
  customerMoney: "Tiền của khách",
  lookup: "Tra cứu",
  // sales-lead
  productsPricing: "Sản phẩm & giá",
  reportsLookup: "Báo cáo & tra cứu",
  // finance
  collections: "Thu tiền & công nợ",
  invoicesRefunds: "Hoá đơn & hoàn tiền",
  /** Kế toán: yêu cầu xin giá chờ nhập giá vốn, bảng giá vốn, bộ khuôn (đợt báo giá theo giá vốn). */
  pricing: "Giá",
  reconcile: "Đối chiếu",
  other: "Khác",
} as const;

/**
 * Rows of a work profile's menu that hold more than one page (`NavSection`): the row says the work, the tabs at the top of
 * its pages say the pages.
 */
export const WORK_PROFILE_SECTION_LABELS = {
  /** Việc trước báo giá: khách xin báo giá, bản thiết kế khách gửi, yêu cầu xin giá. */
  preQuote: "Thiết kế & xin giá",
  orders: "Đơn hàng",
  printConfig: "Cấu hình in",
  // sales
  customers: "Khách hàng",
  afterSale: "Huỷ, trả hàng, hoàn tiền",
  debtInvoices: "Công nợ & hoá đơn",
  creditLimit: "Hạn mức công nợ",
  productsPrices: "Sản phẩm & giá",
  // sales-lead
  assignment: "Phân công khách",
  priceSetup: "Giá & giá vốn",
  products: "Sản phẩm",
  customerMoney: "Tiền của khách",
  // finance
  bankReceipts: "Giao dịch & phiếu thu",
  installments: "Đợt thanh toán",
  creditApproval: "Duyệt công nợ",
  invoices: "Hoá đơn",
  returnsRefunds: "Trả hàng & hoàn tiền",
  feesToEnter: "Phí chờ nhập",
  pricingRequests: "Yêu cầu xin giá",
  costs: "Giá vốn & khung giá",
  records: "Khách, hợp đồng, đơn",
  warehouseDocuments: "Chứng từ kho",
  // sales-lead, finance
  reports: "Báo cáo",
} as const;

/**
 * Other words people know a page by, on top of its name: what one role used to call it, before every page got one name for
 * everybody. The quick search ("Tìm nhanh") still finds the page by them; they are never shown.
 */
export const NAV_ITEM_KEYWORDS: Readonly<Record<string, readonly string[]>> = {
  chat: ["Giám sát chat"],
  contracts: ["Duyệt điều khoản & ký"],
  "credit-holds": ["Chờ Kế toán", "Duyệt công nợ hợp đồng & đơn", "Đơn bị treo tín dụng"],
  "customer-skus": ["SKU riêng của khách"],
  "delivery-failures": ["Giao hàng cần xử lý", "Ngoại lệ giao hàng"],
  "design-quote-requests": ["Yêu cầu báo giá thiết kế"],
  "einvoice-settings": ["Thông tin phát hành"],
  einvoices: ["Hoá đơn của khách", "Hoá đơn VAT"],
  installments: ["Lịch thu của khách"],
  "order-progress": ["Tiến độ & rủi ro giao"],
  quotes: ["Duyệt giá & báo giá"],
  refunds: ["Tiến độ hoàn tiền"],
  returns: ["Trả hàng cần xử lý tài chính", "RMA"],
};

/**
 * Gốc tab "Kho" khi người dùng không mở được Danh mục kho (`warehouse-warehouses:VIEW_PAGE`) — báo thay vì chuyển sang
 * trang sẽ bị chặn (§E1, sửa lỗi "Kho" của Kế toán).
 */
export const WORKSPACE_ENTRY_LABELS = {
  noCatalogueTitle: "Không chọn được kho để làm việc",
  noCatalogueDescription:
    "Tài khoản của bạn không xem được danh mục kho. Chứng từ kho (phiếu nhận, điều chỉnh tồn…) vẫn mở từ menu.",
} as const;

/**
 * Lọc "của tôi" trên danh sách (HOP-DONG-API-1 §C-Q, QUYET-DINH B4): khách mình đang phụ trách hoặc đang lo thay hôm
 * nay — BE `responsibleToMe=true`, không phải người phụ trách lúc lập chứng từ.
 */
export const RESPONSIBLE_TO_ME_LABELS = {
  toggle: "Khách của tôi",
  chip: "Khách của tôi",
  chipValue: "Đang phụ trách / lo thay",
  /** Giá trị của chip khi người dùng tắt lọc mà hồ sơ mặc định bật (Kinh doanh). */
  allValue: "Tất cả khách",
} as const;

/** Nút thu / mở thanh bên ở topbar (vòng kiểm 3 S8: nhãn tiếng Việt, không "sidebar"). */
export const SHELL_TOGGLE_LABELS = {
  collapse: "Thu gọn thanh bên",
  expand: "Mở rộng thanh bên",
  /** Vạch mảnh ở mép phải thanh bên (`SidebarRail`). */
  rail: "Thu gọn hoặc mở rộng",
  reload: "Tải lại dữ liệu trang",
  reloading: "Đang tải lại…",
} as const;
