import { cn } from "cn";

import { CONTRACT_FORM_LABELS } from "@/constants/labels-contract-form";
import { DOCUMENT_LABELS } from "@/constants/labels-document";
import { ORDER_CONTRACT_LABELS } from "@/constants/labels-order-contract";

import { formatDate } from "@/lib/format/date";
import { isSingleDayWindow } from "@/lib/format/delivery-window";
import { formatMoney } from "@/lib/format/money";
import { formatNumber } from "@/lib/format/number";

import { DOC_CELL, DocumentTable } from "@/components/shared/DocumentTable";

import { BatchValueNote } from "./BatchValueNote";
import { ContractPart } from "./ContractPart";

import type { DocumentTableColumn } from "@/components/shared/DocumentTable";
import type { SalesContract } from "../../sales-contract-schemas";

type Batch = SalesContract["deliverySchedule"][number];
type Line = Batch["lines"][number];

const S = ORDER_CONTRACT_LABELS.schedule;
const T = CONTRACT_FORM_LABELS.delivery;
/** Widths in rem, as in the form (`DeliveryScheduleTable`). */
const COLUMN_REM = { item: 13, batch: 9.5, total: 8 };
const HEAD_CELL = cn(DOC_CELL.td, DOC_CELL.pinned, "text-left font-normal");

/** "30 thùng" over "30.000 cái". */
function Quantity({ cartons, units }: Pick<Line, "cartons" | "units">) {
  return (
    <>
      {DOCUMENT_LABELS.cartons(formatNumber(cartons))}
      <span className={DOC_CELL.sub}>{DOCUMENT_LABELS.units(formatNumber(units))}</span>
    </>
  );
}

/**
 * The last day a batch may arrive, the one the contract is held to. A window of several days (contracts drawn up before
 * 04/12/2026) says its first day under it: "20/01/2027 – 22/01/2027" on one line ran over the next batch.
 */
function Deadline({ windowStart, windowEnd }: Pick<Batch, "windowStart" | "windowEnd">) {
  const last = windowEnd ?? windowStart;
  if (!last) return <span className={DOC_CELL.empty}>{S.noWindow}</span>;
  return (
    <>
      <span className="font-medium">{formatDate(last)}</span>
      {windowStart && !isSingleDayWindow(windowStart, last) && (
        <span className={DOC_CELL.sub}>{S.from(formatDate(windowStart))}</span>
      )}
    </>
  );
}

/** Every product of the schedule once, in the order the batches name them. */
function productsOf(schedule: SalesContract["deliverySchedule"]): Line[] {
  const lines = new Map<string, Line>();
  for (const batch of schedule)
    for (const line of batch.lines)
      if (!lines.has(line.orderLineId)) lines.set(line.orderLineId, line);
  return [...lines.values()];
}

/**
 * The delivery schedule as it was written: products down, batches across. When each batch is due stands on the first row,
 * what its goods are worth on the last; with more than one batch every product is added up at the end of its row.
 */
export function ContractDeliveryTable({ contract }: { contract: SalesContract }) {
  const batches = contract.deliverySchedule;
  const products = productsOf(batches);
  const summed = batches.length > 1;
  const linesOf = (product: Line) =>
    batches.map((batch) => batch.lines.find((line) => line.orderLineId === product.orderLineId));
  const columns: DocumentTableColumn[] = [
    { key: "item", label: T.item, pinned: true },
    ...batches.map((batch) => ({
      key: `batch-${batch.seq}`,
      label: T.batch(batch.seq),
      width: "w-38",
      align: "right" as const,
    })),
    ...(summed ? [{ key: "total", label: T.sum, width: "w-32", align: "right" as const }] : []),
  ];
  return (
    <ContractPart title={S.delivery}>
      <DocumentTable
        caption={T.caption}
        columns={columns}
        minWidth={
          COLUMN_REM.item + COLUMN_REM.batch * batches.length + (summed ? COLUMN_REM.total : 0)
        }
      >
        <tbody className="divide-y divide-(--table-line)">
          <tr>
            <th scope="row" className={HEAD_CELL}>
              <span className="text-ink-secondary">{S.window}</span>
            </th>
            {batches.map((batch) => (
              <td key={batch.seq} className={cn(DOC_CELL.td, DOC_CELL.number)}>
                <Deadline windowStart={batch.windowStart} windowEnd={batch.windowEnd} />
              </td>
            ))}
            {summed && <td />}
          </tr>
          {products.map((product) => {
            const lines = linesOf(product);
            return (
              <tr key={product.orderLineId}>
                <th scope="row" className={HEAD_CELL}>
                  <span className={DOC_CELL.name}>{product.designName ?? product.sku}</span>
                  {product.designName && (
                    <span className={cn(DOC_CELL.sub, DOC_CELL.code, "break-words")}>
                      {product.sku}
                    </span>
                  )}
                </th>
                {lines.map((line, index) => (
                  <td key={batches[index]?.seq} className={cn(DOC_CELL.td, DOC_CELL.number)}>
                    {line ? <Quantity {...line} /> : <span className={DOC_CELL.empty}>—</span>}
                  </td>
                ))}
                {summed && (
                  <td className={cn(DOC_CELL.td, DOC_CELL.number, "font-medium")}>
                    <Quantity
                      cartons={lines.reduce((sum, line) => sum + (line?.cartons ?? 0), 0)}
                      units={lines.reduce((sum, line) => sum + (line?.units ?? 0), 0)}
                    />
                  </td>
                )}
              </tr>
            );
          })}
          <tr>
            <th scope="row" className={HEAD_CELL}>
              <span className="text-ink-secondary flex items-center gap-1">
                {S.value} <BatchValueNote />
              </span>
            </th>
            {batches.map((batch) => (
              <td key={batch.seq} className={cn(DOC_CELL.td, DOC_CELL.number)}>
                {formatMoney(batch.value, contract.totals.currency)}
              </td>
            ))}
            {summed && <td />}
          </tr>
        </tbody>
      </DocumentTable>
    </ContractPart>
  );
}
