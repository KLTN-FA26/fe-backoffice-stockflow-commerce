/** Bảng lịch giao trên hợp đồng (back office). Cùng chú thích với storefront (`BATCH_VALUE_LABEL`). */
export const CONTRACT_SCHEDULE_LABELS = {
  /** Giá trị đợt khác tổng đơn vì chỉ tính hàng (UX audit S06-7). */
  batchValueNote: "Giá trị đợt là giá trị hàng của đợt (gồm VAT, chưa gồm phí).",
  batchValueLabel: "Giá trị hàng",
  lines: "Hàng giao",
  lineQuantity: (cartons: number, units: string) =>
    `${cartons.toLocaleString("vi-VN")} thùng · ${units} cái`,
  due: {
    signing: (days: number) => `Sau ký · ${days} ngày`,
    beforeDelivery: (batch: number | null) => (batch ? `Trước xuất · đợt ${batch}` : "Trước xuất"),
    afterDelivery: (batch: number | null, days: number | null) =>
      `Sau giao${batch ? ` · đợt ${batch}` : ""} · ${days != null ? `${days} ngày` : "Hạn tín dụng"}`,
    milestone: (days: number) => `Sau mốc · ${days} ngày`,
  },
  /** Cảnh báo tín dụng của hợp đồng nháp (15 BR-11): vì sao (`creditWarningText`), rồi hệ quả. */
  credit: {
    overdue: "Khách đang có khoản quá hạn.",
    overLimit: (afterDelivery: string, exposure: string, limit: string) =>
      `Phần trả sau giao (${afterDelivery}) cộng dư nợ (${exposure}) vượt hạn mức (${limit}).`,
    waits: "Gửi lúc này sẽ chờ Kế toán duyệt.",
    edit: "Sửa lịch trả",
    send: "Gửi duyệt",
  },
} as const;
