/** Bảng lịch giao trên hợp đồng (back office). Cùng chú thích với storefront (`BATCH_VALUE_LABEL`). */
export const CONTRACT_SCHEDULE_LABELS = {
  /** Giá trị đợt khác tổng đơn vì chỉ tính hàng (UX audit S06-7). */
  batchValueNote: "Giá trị đợt là giá trị hàng của đợt (gồm VAT, chưa gồm phí).",
  batchValueLabel: "Giá trị hàng",
  lines: "Hàng giao",
  lineQuantity: (sku: string, cartons: number, units: string) =>
    `${sku} · ${cartons} thùng · ${units} cái`,
  due: {
    signing: (days: number) => `Sau ký · ${days} ngày`,
    beforeDelivery: (batch: number | null) => (batch ? `Trước xuất · đợt ${batch}` : "Trước xuất"),
    afterDelivery: (batch: number | null, days: number | null) =>
      `Sau giao${batch ? ` · đợt ${batch}` : ""} · ${days != null ? `${days} ngày` : "Hạn tín dụng"}`,
    milestone: (days: number) => `Sau mốc · ${days} ngày`,
  },
  credit: {
    overdue: "Nợ quá hạn",
    exceeded: "Vượt hạn mức",
    limit: "Hạn mức",
    edit: "Sửa lịch trả",
    send: "Gửi duyệt",
    detail: (afterDelivery: string, exposure: string, limit: string) =>
      `Trả sau: ${afterDelivery} · Dư nợ: ${exposure} · Hạn mức: ${limit}. Chờ Kế toán duyệt.`,
  },
} as const;
