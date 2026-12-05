import { QUOTE_FORM_LABELS } from "@/constants/labels-quote-form";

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

/** Hàng tiêu đề của bảng dòng hàng trên form báo giá. */
export function QuoteLinesHead() {
  return (
    <thead className="bg-bg-subtle border-b border-(--table-line) text-left">
      <tr>
        <th scope="col" className={`${HEAD} w-10`}>
          {L.no}
        </th>
        <th scope="col" className={HEAD}>
          {QUOTE_FORM_LABELS.sku.label}
          <Required />
        </th>
        <th scope="col" className={`${HEAD} text-right`}>
          {L.cartons}
          <Required />
        </th>
        <th scope="col" className={`${HEAD} text-right`}>
          {L.units}
        </th>
        <th scope="col" className={`${HEAD} text-right`}>
          {`${QUOTE_FORM_LABELS.cartonPrice.label} (đ)`}
          <Required />
        </th>
        <th scope="col" className={`${HEAD} w-40`}>
          {L.check}
        </th>
        <th scope="col" className={`${HEAD} text-right`}>
          {L.amount}
        </th>
        <th scope="col" className={`${HEAD} w-10`}>
          <span className="sr-only">{L.actions}</span>
        </th>
      </tr>
    </thead>
  );
}
