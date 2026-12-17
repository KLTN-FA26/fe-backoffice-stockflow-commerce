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

const HEAD = "text-ink-primary px-3 py-2 text-[0.8125rem] font-semibold whitespace-nowrap";

/**
 * Hàng tiêu đề của bảng dòng hàng trên form báo giá; bảng `table-fixed` nên độ rộng cột đặt ở đây. `wideLead`: báo giá bổ
 * sung — ô đầu dòng có vai trò và dòng đơn trước khi đổi, cần rộng hơn số thứ tự.
 */
export function QuoteLinesHead({ wideLead = false }: { wideLead?: boolean }) {
  return (
    <thead className="bg-bg-subtle border-b border-(--table-line) text-left">
      <tr>
        <th scope="col" className={`${HEAD} ${wideLead ? "w-52" : "w-12"}`}>
          {L.no}
        </th>
        <th scope="col" className={HEAD}>
          {QUOTE_FORM_LABELS.sku.label}
          <Required />
        </th>
        <th scope="col" className={`${HEAD} w-24 text-right`}>
          {L.cartons}
          <Required />
        </th>
        <th scope="col" className={`${HEAD} w-24 text-right`}>
          {L.units}
        </th>
        {/* Không bắt buộc (ADR-0021): ô trống thì BE lưu giá đề xuất của khung giá. */}
        <th scope="col" className={`${HEAD} w-52 text-right`}>
          {`${QUOTE_FORM_LABELS.cartonPrice.label} (đ)`}
        </th>
        <th scope="col" className={`${HEAD} w-28 text-right`}>
          {C.floor}
        </th>
        <th scope="col" className={`${HEAD} w-28 text-right`}>
          {C.suggested}
        </th>
        <th scope="col" className={`${HEAD} w-36`}>
          {L.check}
        </th>
        <th scope="col" className={`${HEAD} w-32 text-right`}>
          {L.amount}
        </th>
        <th scope="col" className={`${HEAD} w-14`}>
          <span className="sr-only">{L.actions}</span>
        </th>
      </tr>
    </thead>
  );
}
