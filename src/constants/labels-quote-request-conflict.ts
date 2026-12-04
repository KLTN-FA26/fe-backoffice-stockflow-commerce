export const QUOTE_REQUEST_CONFLICT_LABELS = {
  fallback: "Thiết kế đã được yêu cầu báo giá. Vui lòng chọn cách xử lý số thùng.",
  design: "Thiết kế",
  document: "chứng từ đang xử lý",
  where: { REQUEST: "yêu cầu báo giá", QUOTE: "báo giá", SUPPLEMENT: "báo giá bổ sung" },
  choices: { REPLACE: "Thay số thùng", ADD: "Cộng số thùng", SEPARATE: "Lập riêng" },
  line: (name: string, where: string, now: number, asked: number, choices: string) =>
    `${name}: đang có ${now} thùng tại ${where}, yêu cầu ${asked} thùng. ${choices}`,
} as const;
