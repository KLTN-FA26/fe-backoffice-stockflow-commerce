import { Check } from "lucide-react";

export interface WorkCleared {
  /** Nhãn ngắn (≤ 3 chữ) khi mọi hàng đều 0. */
  title: string;
}

/**
 * Mọi hàng đã có số và đều 0: một nhãn ngắn trong dòng đầu trang (trước phạm vi đếm) — KHÔNG thay lưới thẻ; các thẻ vẫn
 * hiện với số 0 để thấy là đã kiểm và không có việc.
 */
export function WorkHomeCleared({ title }: WorkCleared) {
  return (
    <span className="text-ink-primary mr-3 inline-flex items-center gap-1 align-middle font-medium">
      <Check className="text-positive size-3.5 shrink-0" aria-hidden />
      {title}
    </span>
  );
}
