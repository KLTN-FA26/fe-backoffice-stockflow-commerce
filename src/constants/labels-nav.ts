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
  // sales
  customerCare: "Chăm sóc khách",
  selling: "Bán hàng",
  followUp: "Theo dõi thực hiện",
  afterSales: "Sau bán",
  customerMoney: "Tiền của khách",
  lookupTools: "Tra cứu & công cụ",
  // sales-lead
  approveCoordinate: "Duyệt & điều phối",
  customersQuality: "Khách hàng & chất lượng",
  business: "Kinh doanh",
  productsPricing: "Sản phẩm & giá",
  reportsReconcile: "Báo cáo & đối chiếu",
  rareLookup: "Tra cứu ít dùng",
  // finance
  collections: "Thu tiền & công nợ",
  creditApproval: "Duyệt tín dụng",
  /** Kế toán: giá vốn chờ nhập, bảng giá vốn, bộ khuôn (đợt báo giá theo giá vốn). */
  costing: "Giá vốn",
  invoicesRefunds: "Hoá đơn & hoàn",
  reconcile: "Đối chiếu",
  warehouseDocuments: "Chứng từ kho",
  reports: "Báo cáo",
  other: "Khác",
} as const;

/**
 * Nhãn riêng của một mục menu trong từng hồ sơ (§E1), theo id ổn định của mục trong danh mục. Breadcrumb và tìm trang
 * nhanh dùng cùng nhãn này.
 */
export const WORK_PROFILE_ITEM_LABELS = {
  sales: {
    "orders-sales": "Đơn hàng",
    "order-progress": "Tiến độ đơn của khách",
    "delivery-failures": "Giao hàng cần xử lý",
    installments: "Lịch thu của khách",
    "credit-holds": "Chờ Kế toán",
    refunds: "Tiến độ hoàn tiền",
    einvoices: "Hoá đơn của khách",
    "lot-trace": "Truy xuất lô",
  },
  "sales-lead": {
    quotes: "Duyệt giá & báo giá",
    contracts: "Duyệt điều khoản & ký",
    chat: "Giám sát chat",
    "order-progress": "Tiến độ & rủi ro giao",
    "delivery-failures": "Ngoại lệ giao hàng",
    "stock-summary": "Xuất nhập tồn",
  },
  finance: {
    "credit-holds": "Duyệt công nợ hợp đồng & đơn",
    "payment-schedule-queue": "Lịch thanh toán chờ duyệt",
    "einvoice-settings": "Thông tin phát hành",
    returns: "Trả hàng cần xử lý tài chính",
  },
  // Hồ sơ Kho giữ bố cục danh mục `NAV_GROUPS` — không đổi tên mục nào
  warehouse: {},
} as const;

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
 * nay — BE `responsibleToMe=true`. Mặc định bật ở hồ sơ Kinh doanh.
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
