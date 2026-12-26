import {
  PRINT_INCOMPLETE_LABELS,
  PRINT_RULES_LABELS as R,
  PRINT_TYPE_PROBLEM_LABELS,
  PRINT_TYPE_SOURCE_LABELS,
  PRINT_VALUE_SOURCE_LABELS,
} from "@/constants";

import { layoutName } from "@/lib/domain/print-layout";

import { frameText } from "@/features/print-method/rules-selectors";
import { orderSummary } from "@/features/print-method/selectors";

import { DataTable } from "@/components/shared/DataTable";
import { DetailPanel } from "@/components/shared/DetailPanel";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { EffectiveTemplate, PrintOptionRow } from "@/features/print-method/types";

/** Giá trị kèm nhãn nguồn nhỏ (Cách in / Ma trận / Ngoại lệ) — FE-02 §B5 "giá trị lấy từ đâu". */
function Valued({ value, source }: { value: string; source: string | undefined }) {
  return (
    <span className="inline-flex items-baseline gap-1.5">
      <span className="tabular-nums">{value}</span>
      {source && (
        <span className="text-ink-tertiary bg-bg-subtle rounded-(--r-sm) px-1 text-[0.6875rem]">
          {PRINT_VALUE_SOURCE_LABELS[source] ?? source}
        </span>
      )}
    </span>
  );
}

const mm = (value: number | null | undefined) => (value == null ? "—" : `${value} mm`);
const safe = (o: PrintOptionRow) =>
  `${o.safeTopMm ?? 0} / ${o.safeBottomMm ?? 0} / ${o.safeSideMm ?? 0} mm`;

/** Cột bảng lựa chọn in theo hình dạng của mẫu — dùng cả cho bảng trống khi chưa tra / không có quy cách (`null`). */
export const optionColumns = (shape: string | null): ColumnDef<PrintOptionRow>[] => [
  {
    key: "option",
    header: R.colOption,
    cell: (o) => (
      <span className="font-medium">
        {o.methodName} · {layoutName(shape, o.printLayout)}
      </span>
    ),
  },
  {
    key: "colours",
    header: R.colColours,
    cell: (o) => <Valued value={String(o.maxColours)} source={o.sources.maxColours} />,
  },
  {
    key: "frame",
    header: R.colFrame,
    cell: (o) => (
      <Valued value={frameText(o)} source={o.sources.frameWidthMm ?? o.sources.seamMode} />
    ),
  },
  {
    key: "safe",
    header: R.colSafe,
    cell: (o) => <Valued value={safe(o)} source={o.sources.safeTopMm} />,
  },
  {
    key: "bleed",
    header: R.colBleed,
    cell: (o) => <Valued value={mm(o.bleedMm)} source={o.sources.bleedMm} />,
  },
  {
    key: "order",
    header: R.colOrder,
    cell: (o) => <span className="text-ink-secondary">{orderSummary(o)}</span>,
  },
];

/**
 * Một mẫu của quy cách (FE-02 §B5): loại sản phẩm in + nguồn loại / vấn đề, bảng lựa chọn in với nguồn từng giá trị, các
 * ô đáng lẽ được cho mà chưa dùng được kèm lý do.
 */
export function EffectiveTemplateCard({ template }: { template: EffectiveTemplate }) {
  const typeText = template.productTypeName
    ? `${template.productTypeName} · ${PRINT_TYPE_SOURCE_LABELS[template.typeSource ?? ""] ?? template.typeSource ?? ""}`
    : `${R.noType}${template.typeProblem ? ` — ${PRINT_TYPE_PROBLEM_LABELS[template.typeProblem] ?? template.typeProblem}` : ""}`;
  return (
    <DetailPanel
      title={R.template(template.code, template.name)}
      description={`${R.type}: ${typeText}${template.active ? "" : ` · ${R.templateInactive}`}`}
      flush
    >
      {template.options.length === 0 ? (
        <p className="text-ink-tertiary px-4 py-4 text-[0.8125rem]">{R.noOptions}</p>
      ) : (
        <DataTable
          className="rounded-none border-0 shadow-none"
          data={template.options}
          columns={optionColumns(template.shape)}
          rowKey={(o) => `${o.methodCode}|${o.printLayout}`}
          pageSize={20}
        />
      )}
      {template.incomplete.length > 0 && (
        <div className="border-t border-(--table-line) px-4 py-3">
          <p className="text-ink-primary mb-1 text-[0.8125rem] font-medium">{R.incomplete}</p>
          <ul className="text-ink-secondary list-disc space-y-0.5 pl-5 text-[0.8125rem]">
            {template.incomplete.map((row) => (
              <li key={`${row.methodCode}|${row.printLayout}|${row.field ?? ""}`}>
                {row.methodCode} · {layoutName(template.shape, row.printLayout)}:{" "}
                {PRINT_INCOMPLETE_LABELS[row.problem] ?? row.problem}
              </li>
            ))}
          </ul>
        </div>
      )}
    </DetailPanel>
  );
}
