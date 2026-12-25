import { QUOTE_FORM_LABELS } from "@/constants/labels-quote-form";
import { PRICE_CHECK_LABELS as C } from "@/constants/labels-quote-price-check";

const L = QUOTE_FORM_LABELS.lines;
/** Ô bắt buộc của mỗi dòng (kế hoạch 2 bước 5). */
function Required() {
  return (
    <>
      {" "}
      <span className="text-danger" aria-hidden="true">
        *
      </span>
      <span className="sr-only">(bắt buộc)</span>
    </>
  );
}

const HEAD = "text-ink-primary px-3 py-2 text-xs font-semibold whitespace-nowrap";

/**
 * Hàng tiêu đề của bảng dòng hàng trên form báo giá; bảng `table-fixed` nên độ rộng cột đặt ở đây, vừa số dài nhất của
 * cột, phần còn lại là của tên hàng. `removable`: báo giá bổ sung có thêm cột nút bỏ dòng.
 */
export function QuoteLinesHead({ removable = false }: { removable?: boolean }) {
  return (
    <thead className="text-ink-primary bg-bg-subtle border-b border-(--table-line) text-left text-xs">
      <tr>
        <th scope="col" className={`${HEAD} w-11`}>
          {L.no}
        </th>
        <th scope="col" className={HEAD}>
          {QUOTE_FORM_LABELS.sku.label}
        </th>
        <th scope="col" className={`${HEAD} w-19 text-right`}>
          {L.cartons}
        </th>
        <th scope="col" className={`${HEAD} w-25 text-right`}>
          {L.units}
        </th>
        {/* EditQuote (§6.2): every line carries one carton price. */}
        <th scope="col" className={`${HEAD} w-42 text-right`}>
          {`${QUOTE_FORM_LABELS.cartonPrice.label} (₫)`}
          <Required />
        </th>
        <th scope="col" className={`${HEAD} w-30 text-right`}>
          {C.floor}
        </th>
        <th scope="col" className={`${HEAD} w-30 text-right`}>
          {C.suggested}
        </th>
        <th scope="col" className={`${HEAD} w-36`}>
          {L.check}
        </th>
        <th scope="col" className={`${HEAD} w-36 text-right`}>
          {L.amount}
        </th>
        {removable && (
          <th scope="col" className={`${HEAD} w-11`}>
            <span className="sr-only">{L.actions}</span>
          </th>
        )}
      </tr>
    </thead>
  );
}
