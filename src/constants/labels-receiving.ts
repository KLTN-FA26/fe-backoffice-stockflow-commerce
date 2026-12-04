/**
 * Màn Nhận hàng trong tab theo kho (docs 03 §2: NV kho kiểm đếm, quét thùng hàng hoàn, xác nhận — trong phạm vi kho
 * được gán). Danh sách chứng từ nhiều kho vẫn ở nhóm "Nhập kho".
 */
export const RECEIVING_LABELS = {
  title: "Nhận hàng",
  /** Lọc trạng thái chọn một trên toolbar (`?tab=`): mặc định chỉ phiếu đang nhận (DRAFT). */
  tabs: { draft: "Đang nhận", all: "Tất cả" },
  tabsAria: "Lọc phiếu theo trạng thái",
  summaryStatus: "Trạng thái",
  // BE `search` so khớp số phiếu (GoodsReceiptSearch.Criteria.number)
  searchPlaceholder: "Tìm theo số phiếu nhận (GR-…)",
  summarySearch: "Tìm kiếm chính",
  summaryType: "Loại phiếu",
  summaryAll: "Tất cả",
  summaryReceivedAt: "Ngày nhận",
  typeSearch: "Tìm loại phiếu",
  typeEmpty: "Không có loại phiếu",
  createAria: "Tạo mới phiếu nhập theo đơn sản xuất",
  noun: "phiếu nhận",
  emptyDraftTitle: "Kho chưa có phiếu đang nhận",
  emptyAllTitle: "Kho chưa có phiếu nhận",
  emptyDescription:
    "Hàng về từ đơn vị sản xuất thì lập phiếu nhập theo đơn sản xuất; phiếu hàng hoàn được lập ở nhóm Nhập kho.",
} as const;
