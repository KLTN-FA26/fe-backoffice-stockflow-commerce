/** Trạng thái của một phần form (form báo giá, soạn hợp đồng): đủ hay còn thiếu mấy ô — nhãn 1–3 chữ. */
export const SECTION_PROGRESS_LABELS = {
  done: "Xong",
  missing: (count: number) => `Còn thiếu ${count}`,
} as const;
