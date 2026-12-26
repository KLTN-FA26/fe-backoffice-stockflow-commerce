/** Words of the contracts list (`/admin/sales/contracts`): its queues, filters, columns and row menu. */
export const CONTRACT_LIST_LABELS = {
  search: "Tìm theo mã hợp đồng, đơn hàng hoặc khách hàng",
  tabsLabel: "Hợp đồng theo việc đang chờ",
  /** In the order a contract goes through them. */
  tabs: {
    all: "Tất cả",
    draft: "Nháp",
    terms: "Chờ duyệt điều khoản",
    customer: "Chờ khách ký",
    overdue: "Quá hạn ký",
    company: "Chờ công ty ký",
    signed: "Đã ký",
  },
  columns: {
    contract: "Hợp đồng / Đơn hàng",
    status: "Trạng thái",
    customer: "Khách hàng / Sale phụ trách",
    total: "Tổng có thuế",
  },
  openUnnumbered: "Mở hợp đồng",
  revision: (revision: number) => `Phiên bản ${revision}`,
  /** The one date that matters in a contract's present state, under its status. */
  dates: {
    signBy: (day: string) => `Hạn ký ${day}`,
    customerSigned: (day: string) => `Khách ký ${day}`,
    signed: (day: string) => `Ký ngày ${day}`,
  },
  actions: {
    menu: (code: string) => `Thao tác với ${code}`,
    unnamed: "hợp đồng",
    openContract: "Mở hợp đồng",
    openOrder: "Mở đơn",
    openChat: "Mở chat",
  },
  filters: {
    status: "Trạng thái",
    unknownStatus: "Không rõ",
    search: "Tìm kiếm",
    owner: "Sale phụ trách",
    /** The Sales person the contract names is the viewer (BE `mine`); not "Khách của tôi", which asks who looks after the customer today. */
    ownerMe: "Tôi",
    ownerUnknown: "Đang lọc",
    signBy: "Hạn ký",
    before: (day: string) => `trước ${day}`,
    soon: "Sắp hết hạn ký (7 ngày)",
    terms: "Điều khoản",
    optionSearch: "Tìm…",
    optionEmpty: "Không có lựa chọn",
  },
  stats: { show: "Hiện thống kê", hide: "Ẩn thống kê" },
  empty: {
    all: "Chưa có hợp đồng",
    allDescription: "Lập hợp đồng từ tab Hợp đồng của đơn hàng.",
    filtered: "Không tìm thấy kết quả",
    filteredDescription: "Không có hợp đồng khớp bộ lọc hiện tại.",
    clear: "Bỏ bộ lọc",
    /** A queue with nothing in it is good news, not a search that failed. */
    queue: {
      draft: "Không có hợp đồng nháp nào",
      terms: "Không có hợp đồng nào chờ duyệt điều khoản",
      customer: "Không có hợp đồng nào chờ khách ký",
      overdue: "Không có hợp đồng nào quá hạn ký",
      company: "Không có hợp đồng nào chờ công ty ký",
      signed: "Chưa có hợp đồng nào đã ký",
    },
  },
  caption: (shown: number, total: number) => `Hiển thị ${shown} / ${total} hợp đồng`,
} as const;
