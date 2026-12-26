/** Lịch thanh toán mặc định trên hồ sơ khách (HOP-DONG-API-1 §E4) — chữ hiển thị. */
export const PAYMENT_SCHEDULE_COPY = {
  title: "Lịch thanh toán mặc định",
  templateNotice: "Mẫu cho hợp đồng mới; không đổi hợp đồng đã ký.",
  /** `configured=false`: BE trả lịch mặc định của hệ thống, không phải lỗi. */
  defaultNotice: "Khách chưa có lịch riêng. Hợp đồng mới đang dùng lịch mặc định dưới đây.",
  awaiting: "Chờ Kế toán duyệt",
  /** Back to the others, for who approves them. */
  queue: "Mở hàng chờ",
  approved: "Đã duyệt lịch thanh toán.",
  /** Saved again without a part paid after delivery: there is nothing left to approve. */
  approvalNotNeeded: "Lịch mới không có phần trả sau giao, không cần duyệt.",
  loadError: "Không tải được lịch thanh toán của khách.",
  retry: "Thử lại",
  columns: {
    seq: "#",
    name: "Đợt",
    percent: "Tỷ lệ",
    milestone: "Mốc",
    dueDays: "Hạn (ngày)",
  },
  total: "Tổng",
  note: "Ghi chú",
  setBy: "Người đặt",
  approvedBy: "Người duyệt",
  version: "Phiên bản",
  notApproved: "Chưa duyệt",
  /** Everything is paid before the goods go out: accounting has nothing to approve. */
  noApprovalNeeded: "Không cần duyệt",
  unknownMilestone: "Mốc khác",
  edit: "Sửa lịch",
  create: "Đặt lịch riêng",
  approve: "Duyệt",
  /** Asked once more before the approval: there is no command to take it back. */
  approval: {
    title: "Duyệt lịch thanh toán",
    description: "Hợp đồng mới của khách sẽ theo lịch này.",
    customer: "Khách hàng",
    terms: "Điều khoản",
  },
  /** Nhãn nút lưu theo quyền: không có quyền duyệt → bản lưu là đề xuất chờ Kế toán (KE-HOACH §0 Q4). */
  saveProposal: "Lưu đề xuất",
  saveAndApprove: "Lưu và duyệt",
  dialogTitle: "Lịch thanh toán mặc định",
  dialogDescription:
    "Áp dụng cho hợp đồng soạn sau khi lưu. Đợt trả sau giao cần khách có hạn mức công nợ và Kế toán duyệt.",
  /** Tiêu đề cột trên các dòng của hộp sửa lịch. */
  fields: { name: "Tên đợt", percent: "Tỷ lệ (%)", milestone: "Mốc", dueDays: "Hạn (ngày)" },
  addInstallment: "Thêm đợt",
  removeInstallment: (n: number) => `Bỏ đợt ${n}`,
  installmentName: (n: number) => `Tên đợt ${n}`,
  installmentPercent: (n: number) => `Tỷ lệ đợt ${n} (%)`,
  installmentMilestone: (n: number) => `Mốc đợt ${n}`,
  installmentDueDays: (n: number) => `Hạn đợt ${n} (ngày, để trống nếu không có)`,
  totalNow: (total: string) => `Tổng hiện tại: ${total}%`,
  stale: "Người khác vừa lưu lịch thanh toán của khách này. Các ô bên dưới vẫn là bản cũ của bạn.",
  reloadLatest: "Tải lại theo bản mới",
} as const;
