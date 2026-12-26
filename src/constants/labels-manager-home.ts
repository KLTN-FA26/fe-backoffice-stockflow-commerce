/** Figures under the work on the Sales Manager's home (owner, 25/12/2026). */
export const MANAGER_HOME_LABELS = {
  title: "Tình hình kinh doanh",
  /** By the orders placed; Tổng quan tài chính has another revenue, "theo HĐ điện tử". */
  revenue: "Doanh thu theo đơn",
  orders: (count: string, average: string) => `${count} đơn, trung bình ${average}`,
  noOrders: "Chưa có đơn",
  /** The basis of the same name in Báo cáo biên. */
  margin: "Biên đơn đã chốt",
  overdueOf: (items: string, customers: string) => `${items} khoản của ${customers} khách`,
  contractsLate: (count: string) => `${count} quá hạn ký`,
  loadError: "Không tải được.",
} as const;
