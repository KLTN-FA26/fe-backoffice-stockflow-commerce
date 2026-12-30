/**
 * Chữ của trang SKU khách (`/admin/customer-skus`) và của việc đổi trạng thái một SKU riêng — dùng chung với thẻ SKU ở
 * trang khách hàng (docs 01 §2, §4.8, §5.2).
 */

export const CUSTOMER_SKU_ACTION_LABELS = {
  activate: "Kích hoạt lại",
  block: "Tạm chặn",
  obsolete: "Ngừng dùng",
} as const;

export const CUSTOMER_SKU_CONFIRM = {
  block: {
    title: (sku: string) => `Tạm chặn SKU ${sku}?`,
    description: "Không đưa được SKU này vào báo giá hay đơn mới cho tới khi kích hoạt lại.",
  },
  obsolete: {
    title: (sku: string) => `Ngừng dùng SKU ${sku}?`,
    description:
      "SKU ngừng dùng không bán lại được và không hoàn tác. Chứng từ cũ vẫn giữ nguyên, hàng còn trong kho vẫn giao và điều chỉnh được.",
  },
} as const;

export const CUSTOMER_SKU_PAGE_LABELS = {
  navLabel: "SKU khách",
  searchPlaceholder: "Tìm theo SKU, tên, quy cách gốc, sản phẩm",
  columns: {
    sku: "SKU",
    name: "Tên",
    customer: "Khách hàng",
    productName: "Sản phẩm",
    sourceSku: "Quy cách gốc",
    status: "Trạng thái",
    createdAt: "Ngày tạo",
    actions: "Thao tác",
  },
  filter: {
    search: "Tìm kiếm",
    sku: "Tìm theo SKU…",
    name: "Tìm theo tên…",
    product: "Tìm theo tên, mã sản phẩm…",
    sourceSku: "Tìm theo SKU quy cách gốc…",
    ofProduct: "Của sản phẩm",
    /** Link từ trang sản phẩm lọc theo id mà không có dòng nào để đọc tên. */
    selectedProduct: "Sản phẩm đã chọn",
    visibleColumns: "Cột hiển thị",
    range: (from: string, to: string) =>
      from && to ? `${from} – ${to}` : from ? `Từ ${from}` : `Đến ${to}`,
  },
  shown: (count: number) => `Hiển thị ${count} SKU khách`,
  rowActions: (sku: string) => `Thao tác với SKU ${sku}`,
  viewDetail: "Xem chi tiết",
  listError: "Không tải được danh sách SKU khách",
  listErrorDescription: "Hãy thử tải lại hoặc kiểm tra kết nối máy chủ.",
  noMatch: "Không SKU khách nào khớp bộ lọc hiện tại.",
  empty: "Chưa có SKU khách",
  emptyDescription: "SKU khách có khi thiết kế của khách được duyệt; Điều phối nhập mã lúc duyệt.",
  /** Docs 01 §5.2: kích hoạt lại cần sản phẩm và quy cách gốc đang đăng bán. */
  activateBlocked: "Sản phẩm hoặc quy cách gốc chưa xuất bản nên chưa kích hoạt lại được.",
  detail: {
    profile: "Hồ sơ SKU khách",
    lifecycle: "Vòng đời SKU khách",
    moreActions: "Thao tác khác với SKU",
    customer: "Khách hàng",
    product: "Sản phẩm",
    source: "Quy cách gốc",
    unitsPerCarton: "Cái / thùng",
    noCarton: "Quy cách gốc chưa khai thùng",
    createdAt: "Ngày tạo",
    obsoletedAt: "Ngừng dùng lúc",
    tax: "Thuế GTGT",
    noTax: "Chưa khai nhóm thuế",
    approved: "Thiết kế đã duyệt và quy cách in",
    approvedNote: "Cố định theo bản đã duyệt; đổi cách in thì khách cần gửi duyệt thiết kế mới.",
    method: "Cách in",
    layout: "Vùng in",
    colours: "Số màu",
    plates: "Số bản",
    noPrint: "Bản duyệt này không có thông tin in.",
    noDesign: "SKU này không gắn thiết kế.",
    notFound: "Không tìm thấy SKU khách",
    notFoundDescription: "SKU khách này không tồn tại hoặc đường dẫn không đúng.",
    tabs: "Thông tin khác của SKU",
    stock: "Tồn kho",
    reservations: "Giữ chỗ",
    movements: "Nhập xuất",
    costs: "Giá vốn",
    lastSold: "Giá bán gần nhất",
  },
} as const;
