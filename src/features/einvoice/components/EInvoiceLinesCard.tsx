"use client";

import { EINVOICE_LABELS } from "@/constants/labels-einvoice";
import { ORDER_FINANCE_LABELS } from "@/constants";
import { formatMoney, formatNumber, formatRatePercent } from "@/lib/format";
import { CELL, moneyCell, StackText } from "@/components/shared/column-helpers";
import { DataTable } from "@/components/shared/DataTable";
import { DetailPanel } from "@/components/shared/DetailPanel";
import { TotalsFigure, TotalsNote, TotalsStrip } from "@/components/shared/TotalsStrip";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { EInvoice, EInvoiceLine } from "../types";

const D = EINVOICE_LABELS.detail;
const C = EINVOICE_LABELS.lineColumns;
const F = ORDER_FINANCE_LABELS;

/** BE gửi thuế suất dạng phần trăm (8 = 8%, `EInvoiceLine.taxRate`), không phải phân số. */
const rate = (value: number | null | undefined) =>
  value == null ? D.notTaxable : formatRatePercent(value);

/**
 * Demo D-9: BE gửi dòng nguyên thùng theo đơn vị **thùng** (`EInvoiceDrafts`: `quantity` = số thùng,
 * `unit` = "Thùng", `unitPrice` = giá một thùng, `unitsPerCarton` = số cái / thùng); dòng lẻ cái thì
 * `unitsPerCarton` trống và `quantity` là số cái. Dòng phụ dưới tên chỉ quy đổi thùng ra cái ("3 thùng × 1.000 cái = 3.000
 * cái", dấu âm của dòng giảm bỏ đi).
 */
function cartonHint(line: EInvoiceLine): string | null {
  if (!line.unitsPerCarton) return null;
  const cartons = Math.abs(line.quantity);
  return `${formatNumber(cartons)} thùng × ${formatNumber(line.unitsPerCarton)} cái = ${formatNumber(cartons * line.unitsPerCarton)} cái`;
}

function NameCell({ line }: { line: EInvoiceLine }) {
  const hint = cartonHint(line);
  return (
    <StackText
      main={line.itemName}
      sub={
        (line.sku || hint) && (
          <>
            {line.sku && <span className="block font-mono">{line.sku}</span>}
            {hint && <span className="block">{hint}</span>}
          </>
        )
      }
    />
  );
}

function lineColumns(currency: string): ColumnDef<EInvoiceLine>[] {
  const money = (amount: number) => formatMoney(amount, currency);
  return [
    { key: "no", header: C.no, cell: (line) => <span className={CELL.ref}>{line.lineNo}</span> },
    {
      key: "name",
      header: C.name,
      className: "w-full min-w-56 whitespace-normal",
      cell: (line) => <NameCell line={line} />,
    },
    {
      key: "quantity",
      header: C.quantity,
      align: "right",
      cell: (line) => (
        <span className={CELL.number}>{`${formatNumber(line.quantity)} ${line.unit}`}</span>
      ),
    },
    moneyCell("unitPrice", C.unitPrice, (line) => line.unitPrice, money),
    {
      key: "taxRate",
      header: C.taxRate,
      align: "right",
      cell: (line) => <span className={CELL.number}>{rate(line.taxRate)}</span>,
    },
    moneyCell("amount", C.amount, (line) => line.amount, money),
    moneyCell("tax", C.tax, (line) => line.taxAmount, money),
  ];
}

/**
 * Dòng hàng / dòng phí (docs 21 §4.1 bước 2) và tổng của hoá đơn ngay dưới: tiền trước thuế, thuế theo từng thuế suất, tổng có
 * thuế, số tiền bằng chữ. Dòng âm là điều chỉnh giảm. Mọi dòng trên một bảng, vì tổng bên dưới là của tất cả.
 */
export function EInvoiceLinesCard({ invoice }: { invoice: EInvoice }) {
  const { lines, totalsByRate, currency } = invoice;
  const money = (amount: number) => formatMoney(amount, currency);
  const only = totalsByRate.length === 1 ? totalsByRate[0] : undefined;
  return (
    <DetailPanel title={D.lines} count={lines.length} flush>
      <DataTable
        columns={lineColumns(currency)}
        data={lines}
        rowKey={(line) => line.id}
        pageSize={Math.max(lines.length, 1)}
        label={D.lines}
      />
      <TotalsStrip>
        <TotalsFigure label={lines.some((line) => line.kind === "FEE") ? F.netWithFees : F.net}>
          {money(invoice.subtotal)}
        </TotalsFigure>
        <TotalsFigure
          label={F.tax}
          notes={
            only ? (
              <TotalsNote>{D.rateOnly(rate(only.taxRate))}</TotalsNote>
            ) : (
              totalsByRate.map((row) => (
                <TotalsNote key={String(row.taxRate)}>
                  {D.rateSplit(rate(row.taxRate), money(row.taxAmount), money(row.amount))}
                </TotalsNote>
              ))
            )
          }
        >
          {money(invoice.taxTotal)}
        </TotalsFigure>
        <TotalsFigure label={F.total} strong>
          {money(invoice.grandTotal)}
        </TotalsFigure>
      </TotalsStrip>
      {invoice.amountInWords && (
        <p className="text-ink-secondary px-4 pb-3 text-right text-xs">
          {D.inWords(invoice.amountInWords)}
        </p>
      )}
    </DetailPanel>
  );
}
