"use client";

import { PRICING_REQUEST_FORM_LABELS as F } from "@/constants/labels-pricing-request-form";
import { useCustomerSkus } from "@/lib/references/customer-skus";

import { OptionCombobox } from "@/components/shared/OptionCombobox";

import { evenSplit } from "../../selectors";
import { LineRow } from "./LineRow";

import type { PricingRequestFormValues } from "../../input-schemas";

type Line = PricingRequestFormValues["lines"][number];
const HEAD = "text-ink-primary px-3 py-2 text-[0.8125rem] font-semibold whitespace-nowrap";
const SKU_TEXT = {
  ariaLabel: F.addSku,
  placeholder: F.skuPick,
  search: F.skuSearch,
  loading: F.addressLoading,
  empty: F.skuEmpty,
  failed: F.addressFailed,
  retry: F.retry,
};

/** Dòng hàng: số thùng và số thùng từng đợt (tổng phải bằng), thêm SKU sẵn có của khách, bỏ dòng. */
export function LinesEditor({
  customerId,
  batchCount,
  lines,
  errors,
  onChange,
}: {
  customerId: string;
  batchCount: number;
  lines: readonly Line[];
  errors: Record<string, string>;
  onChange: (lines: Line[]) => void;
}) {
  const skus = useCustomerSkus(customerId, !!customerId);
  const taken = new Set(lines.map((line) => line.sku));
  const options = (skus.data ?? [])
    .filter((sku) => sku.status === "ACTIVE" && !taken.has(sku.sku))
    .map((sku) => ({ value: sku.sku, label: sku.sku, detail: sku.name }));
  // "Đợt n chưa có thùng nào" (`batches.<n>`) belongs to this table, not to the batch count field.
  const batchErrors = Array.from({ length: batchCount }, (_, batch) => errors[`batches.${batch}`]);
  const update = (index: number, patch: Partial<Line>) =>
    onChange(lines.map((line, at) => (at === index ? { ...line, ...patch } : line)));
  const add = (value: string) => {
    const sku = skus.data?.find((item) => item.sku === value);
    if (!sku) return;
    onChange([
      ...lines,
      {
        sku: sku.sku,
        designId: sku.designSnapshotId ?? null,
        productName: sku.name,
        unitsPerCarton: sku.unitsPerCarton ?? 0,
        amendsOrderLineId: null,
        moq: null,
        cartons: 0,
        batchCartons: evenSplit(0, batchCount),
      },
    ]);
  };
  return (
    <div>
      {/* Same table rhythm as the quote form's lines (header bar, 12px cell padding, numbers right-aligned). */}
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-bg-subtle border-b border-(--table-line) text-left">
            <tr>
              <th scope="col" className={HEAD}>
                {F.col.sku}
              </th>
              <th scope="col" className={HEAD}>
                {F.col.product}
              </th>
              <th scope="col" className={`${HEAD} w-24 text-right`}>
                {F.col.unitsPerCarton}
              </th>
              <th scope="col" className={`${HEAD} w-32 text-right`}>
                {F.col.cartons}
              </th>
              {batchCount > 1 &&
                Array.from({ length: batchCount }, (_, batch) => (
                  <th key={batch} scope="col" className={`${HEAD} w-28 text-right`}>
                    {F.col.batch(batch + 1)}
                  </th>
                ))}
              <th scope="col" className={`${HEAD} w-12`} />
            </tr>
          </thead>
          <tbody className="divide-y divide-(--table-line)">
            {lines.map((line, index) => (
              <LineRow
                key={line.sku}
                line={line}
                batchCount={batchCount}
                error={errors[`lines.${index}.cartons`] ?? errors[`lines.${index}.batchCartons`]}
                onChange={(patch) => update(index, patch)}
                onRemove={() => onChange(lines.filter((_, at) => at !== index))}
              />
            ))}
          </tbody>
        </table>
      </div>
      <div className="space-y-2 border-t border-(--table-line) p-4">
        {[errors.lines, ...batchErrors].filter(Boolean).map((message) => (
          <p key={message} className="text-danger text-xs" role="alert">
            {message}
          </p>
        ))}
        {customerId && (
          <div className="max-w-md">
            <OptionCombobox
              id="pricing-add-sku"
              text={SKU_TEXT}
              displayValue=""
              options={options}
              loading={skus.isPending}
              failed={skus.isError}
              onRetry={() => void skus.refetch()}
              onSelect={add}
            />
          </div>
        )}
      </div>
    </div>
  );
}
