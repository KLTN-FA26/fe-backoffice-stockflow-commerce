/**
 * Bằng chứng của kết quả giao (✅ chốt lại 04/12/2026, docs 09 §4.3 bước 2 và 5, BR-28, open-questions D139): ghi nhận
 * "đã giao" và mỗi lần sửa tay kết quả giao (cả hai chiều) bắt buộc 1–5 file PDF hoặc ảnh, tải lên trước khi xác nhận.
 *
 * Tầng thấp nhất: không import gì từ `src/` ngoài `constants/`.
 */

/** Số file mỗi lần (BE `DeliveryOutcomeEvidence.MOST`). */
export const OUTCOME_EVIDENCE_LIMITS = { min: 1, max: 5 } as const;

export const OUTCOME_EVIDENCE_LABELS = {
  /** Nhãn ô trong hộp thoại ghi nhận đã giao (bằng chứng lưu làm biên bản giao nhận). */
  deliveredLabel: "Ảnh / biên bản giao nhận",
  /** Nhãn ô trong hộp thoại sửa kết quả giao. */
  correctionLabel: "Bằng chứng sửa kết quả",
  required: "Bắt buộc",
  hint: (max: number) => `Tải lên 1–${max} file PDF hoặc ảnh JPEG / PNG, mỗi file tối đa 25 MB.`,
  deliveredHint: "File được lưu làm biên bản giao nhận (POD) của lô giao.",
  correctionHint: "Bắt buộc cả khi lô đã có biên bản giao nhận từ trước.",
  limitReached: (max: number) => `Đã đủ ${max} file — xoá bớt nếu muốn đổi file.`,
  missing: "Tải lên ít nhất một file bằng chứng trước khi xác nhận.",
  waiting: "Đợi các file tải lên xong rồi mới xác nhận.",
  uploading: (percent: number) => `Đang tải lên ${percent}%`,
  preparing: "Đang chuẩn bị…",
  uploaded: "Đã tải lên",
  failed: "Tải lên lỗi",
  remove: (fileName: string) => `Xoá “${fileName}”`,
  /** Lịch sử sửa kết quả kèm file (thẻ trên màn lô giao). */
  history: {
    title: "Lịch sử sửa kết quả giao",
    empty: "Chưa sửa kết quả giao lần nào.",
    change: (from: string, to: string) => `${from} → ${to}`,
    by: (name: string) => `bởi ${name}`,
    noFiles: "Lần sửa này có trước quy định bắt buộc bằng chứng nên không có file.",
    proofTag: "Lưu làm biên bản giao nhận",
    loadFailed: "Không tải được lịch sử sửa kết quả giao.",
    why: "Lý do sửa",
    download: (fileName: string) => `Tải xuống “${fileName}”`,
    downloadFailed: "Không mở được file để tải xuống. Thử lại.",
    /** Kết quả trước / sau của lần sửa; mã lạ hiện nguyên mã. */
    status: { DELIVERED: "Đã giao", DELIVERY_FAILED: "Giao thất bại" } as Record<string, string>,
  },
} as const;
