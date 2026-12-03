import { QUOTE_SHIPPING_LABELS } from "@/constants/labels-quote-shipping";

/**
 * Nhãn "Nội bộ" cạnh tiêu đề phần ngân sách vận chuyển (GIAO-DIEN §5): khách chỉ thấy một dòng phí vận chuyển, nên phần
 * này không lên PDF — thay cho câu ghi chú dài cuối khung.
 */
export function InternalBadge() {
  return (
    <span className="border-border-default text-ink-secondary rounded-(--r-sm) border px-1.5 py-px text-xs font-medium">
      {QUOTE_SHIPPING_LABELS.note}
    </span>
  );
}
