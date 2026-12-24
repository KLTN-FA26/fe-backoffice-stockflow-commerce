"use client";

import { useWatch } from "react-hook-form";

import { QUOTE_FORM_LABELS } from "@/constants/labels-quote-form";
import { CARTON_SURCHARGE_LABELS as C } from "@/constants/labels-quote-pricing";
import { DetailPanel } from "@/components/shared/DetailPanel";

import { CartonSurchargeRow } from "./CartonSurchargeRow";
import { FEE_NUM } from "./fee-cell-classes";
import { PlateCheckRow } from "./PlateFeeFacts";
import { PlateFeeRow } from "./PlateFeeRow";

import type { UseFormReturn } from "react-hook-form";
import type { Quote, QuoteFormValues } from "@/features/quote/types";

const F = QUOTE_FORM_LABELS.fees;
const HEAD = "text-ink-primary px-3 py-2 text-xs font-semibold whitespace-nowrap";

/** One SKU of the fee table: its line (for the surcharge) and its plate fee, either of which may be missing. */
interface FeeGroup {
  sku: string;
  lineIndex: number | null;
  plateIndex: number | null;
}

const keyOf = (sku: string) => sku.trim().toUpperCase();

/**
 * The SKUs of the fee table in the lines' order: each line with a SKU (its surcharge), with the plate fee of that SKU if
 * the BE added one; then a plate fee whose SKU is on no line any more (it stays until the next save drops it).
 */
function feeGroups(
  lines: readonly { sku?: string }[],
  plates: readonly { sku: string }[],
): FeeGroup[] {
  const plateOf = new Map(plates.map((plate, index) => [keyOf(plate.sku), index]));
  const groups: FeeGroup[] = [];
  const seen = new Set<string>();
  lines.forEach((line, index) => {
    const sku = (line.sku ?? "").trim();
    if (sku === "") return;
    seen.add(keyOf(sku));
    groups.push({ sku, lineIndex: index, plateIndex: plateOf.get(keyOf(sku)) ?? null });
  });
  plates.forEach((plate, index) => {
    if (!seen.has(keyOf(plate.sku)))
      groups.push({ sku: plate.sku, lineIndex: null, plateIndex: index });
  });
  return groups;
}

/**
 * Phí của báo giá (14 BR-17, BR-20 sửa 2026-12-01), một bảng nhóm theo SKU (chủ dự án 06/12/2026): đầu nhóm là tên sản phẩm
 * và mã SKU, dưới là các khoản phí của SKU đó, cùng cột đơn giá / số lượng / VAT / ghi chú / thành tiền.
 * - Phí khuôn / bản in (ADR-0021): BE quyết theo kiểm phí khuôn của báo giá (`priceCheck.plateFees`) khi lưu nháp —
 *   REQUIRED: một ô tiền (trống = BE điền giá sàn của khuôn), VAT riêng (pricing plan §3), sàn và kết luận cạnh bên;
 *   REFUSED / NOT_READY chưa nhập: một hàng chỉ đọc, không ô tiền (BE từ chối / bỏ khoản gõ vào). Không cho thêm tay.
 * - Phụ phí (pricing plan §4): mỗi dòng một mức / thùng kèm lý do khách đọc; BE lập dòng CARTON_SURCHARGE.
 * Không còn phí vận chuyển (chủ dự án 18/12/2026): giá một thùng đã gồm giao hàng.
 */
export function QuoteFeesEditor({
  form,
  quote,
  step,
}: {
  form: UseFormReturn<QuoteFormValues>;
  quote: Quote;
  step?: number;
}) {
  const [plateFees, lines] = useWatch({ control: form.control, name: ["plateFees", "lines"] });
  const groups = feeGroups(lines ?? [], plateFees ?? []);
  const names = new Map(
    quote.lines.map((line) => [keyOf(line.sku), line.designName ?? line.productName ?? null]),
  );
  // ADR-0021: the BE's plate fee decision per SKU, as of the last save (a draft's live check).
  const checks = new Map(
    (quote.priceCheck?.plateFees ?? []).map((check) => [keyOf(check.sku), check]),
  );

  return (
    <DetailPanel title={QUOTE_FORM_LABELS.sections.fees} step={step} flush>
      {/* Form mới: phí khuôn do BE thêm khi lưu nháp — không cần một câu nhắc. */}
      {(plateFees ?? []).length === 0 && checks.size === 0 && (
        <p className="text-ink-secondary px-4 pt-3 text-sm">{F.plateNone}</p>
      )}
      {groups.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[56rem] text-sm">
            <caption className="sr-only">{F.table}</caption>
            <thead className="text-ink-primary bg-bg-subtle border-b border-(--table-line) text-left text-xs">
              <tr>
                <th scope="col" className={`${HEAD} w-48`}>
                  {F.columns.item}
                </th>
                <th scope="col" className={`${HEAD} w-48 text-right`}>
                  {F.columns.price}
                </th>
                <th scope="col" className={`${HEAD} w-28 text-right`}>
                  {F.columns.quantity}
                </th>
                <th scope="col" className={`${HEAD} w-28 text-right`}>
                  {F.columns.vat}
                </th>
                <th scope="col" className={HEAD}>
                  {F.columns.note}
                </th>
                <th scope="col" className={`${HEAD} w-36 text-right`}>
                  {F.columns.amount}
                </th>
              </tr>
            </thead>
            {groups.map((group) => {
              const name = names.get(keyOf(group.sku)) ?? null;
              const check = checks.get(keyOf(group.sku));
              // "Dòng 1 · Ly 12oz xanh": the line number and the product name as one heading.
              const title = [
                group.lineIndex === null ? null : `${C.columns.line} ${group.lineIndex + 1}`,
                name ?? group.sku,
              ]
                .filter(Boolean)
                .join(" · ");
              return (
                <tbody
                  key={`${group.lineIndex}-${group.plateIndex}`}
                  className="border-b border-(--table-line) last:border-b-0"
                >
                  <tr>
                    <th scope="colgroup" colSpan={6} className="px-3 pt-3 pb-0.5 text-left">
                      <span className="flex min-w-0 items-baseline gap-2">
                        <span
                          className="text-ink-primary truncate text-[0.8125rem] font-semibold"
                          title={title}
                        >
                          {title}
                        </span>
                        {name && (
                          <span
                            className={`text-ink-secondary shrink-0 text-xs font-normal ${FEE_NUM}`}
                          >
                            {group.sku}
                          </span>
                        )}
                      </span>
                    </th>
                  </tr>
                  {group.plateIndex !== null ? (
                    <PlateFeeRow
                      form={form}
                      index={group.plateIndex}
                      sku={plateFees?.[group.plateIndex]?.sku ?? group.sku}
                      check={check}
                    />
                  ) : (
                    check && <PlateCheckRow check={check} />
                  )}
                  {group.lineIndex !== null && (
                    <CartonSurchargeRow
                      form={form}
                      index={group.lineIndex}
                      cartons={lines?.[group.lineIndex]?.cartons}
                    />
                  )}
                </tbody>
              );
            })}
          </table>
        </div>
      )}
    </DetailPanel>
  );
}
