"use client";

import { useId, useState } from "react";

import {
  PRINT_INCOMPLETE_LABELS,
  PRINT_METHOD_LABELS,
  PRINT_RULES_LABELS as R,
  PRINT_TYPE_PROBLEM_LABELS,
  PRINT_TYPE_SOURCE_LABELS,
  PRINT_VALUE_SOURCE_LABELS,
} from "@/constants";

import { layoutName } from "@/lib/domain/print-layout";
import { materialLabel, usePrintMaterials } from "@/lib/references/print-materials";

import { frameText, methodDetails } from "@/features/print-method/rules-selectors";
import { orderSummary } from "@/features/print-method/selectors";

import { DataTable } from "@/components/shared/DataTable";
import { DetailPanel, Fact, FactGroup } from "@/components/shared/DetailPanel";
import { MoreToggle } from "@/components/shared/MoreToggle";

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

/** Mực, nét và chữ nhỏ nhất theo từng cách in của mẫu — nội dung phụ, thu gọn mặc định (backoffice-erp-ui B15). */
function MethodDetails({ template }: { template: EffectiveTemplate }) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  return (
    <div className="border-t border-(--table-line) px-4 py-3">
      <MoreToggle
        label={R.more}
        openLabel={R.moreClose}
        open={open}
        onOpenChange={setOpen}
        controls={panelId}
      />
      <div id={panelId} hidden={!open} className="space-y-4 pt-3">
        {open &&
          methodDetails(template.options, template.shape).map((method) => (
            <FactGroup key={method.code} title={method.name}>
              {method.facts.map(([label, value]) => (
                <Fact key={label} label={label}>
                  {value}
                </Fact>
              ))}
              {method.note && (
                <Fact label={PRINT_METHOD_LABELS.customerNote} wide>
                  {method.note}
                </Fact>
              )}
            </FactGroup>
          ))}
      </div>
    </div>
  );
}

/** Loại sản phẩm in kèm nguồn (hoặc vì sao chưa có loại), chất liệu của model, và mẫu đang tắt. */
function templateDescription(template: EffectiveTemplate, material: string | null): string {
  const { productTypeName, typeSource, typeProblem } = template;
  const type = productTypeName
    ? `${productTypeName}${typeSource ? ` · ${PRINT_TYPE_SOURCE_LABELS[typeSource] ?? typeSource}` : ""}`
    : `${R.noType}${typeProblem ? ` — ${PRINT_TYPE_PROBLEM_LABELS[typeProblem] ?? typeProblem}` : ""}`;
  return [
    `${R.type}: ${type}`,
    material && `${R.material}: ${material}`,
    !template.active && R.templateInactive,
  ]
    .filter(Boolean)
    .join(" · ");
}

/**
 * Một mẫu của quy cách (FE-02 §B5): loại sản phẩm in + nguồn loại / vấn đề, chất liệu, bảng lựa chọn in với nguồn từng
 * giá trị, mực và nét của từng cách in ("Xem thêm"), các ô đáng lẽ được cho mà chưa dùng được kèm lý do.
 */
export function EffectiveTemplateCard({ template }: { template: EffectiveTemplate }) {
  const materials = usePrintMaterials({ enabled: template.material != null });
  const material = template.material
    ? materialLabel(materials.data, template.shape, template.material)
    : null;
  return (
    <DetailPanel
      title={R.template(template.code, template.name)}
      description={templateDescription(template, material)}
      flush
    >
      {template.options.length === 0 ? (
        <p className="text-ink-tertiary px-4 py-4 text-[0.8125rem]">{R.noOptions}</p>
      ) : (
        <>
          <DataTable
            className="rounded-none border-0 shadow-none"
            data={template.options}
            columns={optionColumns(template.shape)}
            rowKey={(o) => `${o.methodCode}|${o.printLayout}`}
            pageSize={20}
          />
          <MethodDetails template={template} />
        </>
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
