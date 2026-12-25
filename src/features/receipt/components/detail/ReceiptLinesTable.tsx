"use client";

import { RECEIPT_CARTON_LABELS, UI_LABELS } from "@/constants";
import { useRowHighlight } from "@/hooks/use-row-highlight";
import { formatNumber } from "@/lib/format/number";
import { putawayCartons } from "@/features/receipt/carton-selectors";
import { CELL, EmptyCell } from "@/components/shared/column-helpers";
import { DataTable } from "@/components/shared/DataTable";

import { LineCartonsCell } from "../cartons/LineCartonsCell";
import { LineNoteCell } from "./LineNoteCell";

import type { GoodsReceipt, ReceiptLineDto } from "@/features/receipt/types";
import type { ColumnDef } from "@/components/shared/DataTable";

const PROGRESS = UI_LABELS.receipt.productionProgress;
const COL = UI_LABELS.receipt.lineColumn;
const FIELD = UI_LABELS.receipt.field;
/** Số kèm chữ ("4/10 thùng"): phông chữ thường; mono chỉ cho mã và số đứng một mình. */
const COUNT = "tabular-nums whitespace-nowrap";

/** Chờ cất: số thùng trước (kho cất theo thùng), số cái nhạt bên dưới; dòng không có cỡ thùng chỉ hiện số cái. */
function PutawayCell({ line }: { line: ReceiptLineDto }) {
  const pieces = FIELD.pieceCount(formatNumber(line.quantityForPutaway));
  const split = putawayCartons(line);
  if (!split) return <span className={COUNT}>{pieces}</span>;
  return (
    <span className="flex flex-col items-end">
      <span className={`text-ink-primary font-medium ${COUNT}`}>
        {FIELD.cartonCount(formatNumber(split.cartons))}
        {split.loose > 0 && ` + ${FIELD.pieceCount(formatNumber(split.loose))}`}
      </span>
      <span className={`text-ink-tertiary text-xs ${COUNT}`}>{pieces}</span>
    </span>
  );
}

/**
 * 4A-5: thùng của dòng so với dòng Đơn sản xuất — đã nhận / đặt, phiếu này, còn lại. Phiếu nháp: `remaining` =
 * đặt − đã nhận − phiếu này, nên phải hiện cả phần của phiếu này thì ba số mới cộng khớp.
 */
function ProductionProgress({ line }: { line: ReceiptLineDto }) {
  const p = line.production;
  if (!p) return <EmptyCell />;
  return (
    <div className={COUNT}>
      <div className="text-ink-primary">
        {PROGRESS.cartonsOfOrdered(p.receivedCartons, p.orderedCartons)}
      </div>
      <div className="text-ink-tertiary text-xs">{PROGRESS.thisReceipt(p.thisReceiptCartons)}</div>
      <div className="text-ink-tertiary text-xs">{PROGRESS.remaining(p.remainingCartons)}</div>
    </div>
  );
}

const code = (value: string | null | undefined, className: string = CELL.ref) =>
  value ? <span className={`${className} whitespace-nowrap`}>{value}</span> : <EmptyCell />;

/**
 * Dòng nhận theo dữ liệu BE (`GoodsReceiptResponse.lines`): SKU, SL, thùng LPN, lô, khu nhận; phiếu theo Đơn sản
 * xuất có thêm tiến độ thùng của dòng Đơn sản xuất. Phiếu đã xác nhận thêm SL còn chờ cất. `DataTable` tự có khung —
 * trang đặt trong `DetailSection bare` (backoffice-erp-ui B14).
 */
export function ReceiptLinesTable({
  receipt,
  draft = false,
}: {
  receipt: GoodsReceipt;
  draft?: boolean;
}) {
  // Vào bằng nút của toast sau khi cất thùng (`?highlight=<id dòng nhận>`): dòng của thùng vừa cất nổi lên rồi mờ
  const highlight = useRowHighlight();
  // Cột Ghi chú chỉ hiện khi có dòng nào có ghi chú — cột trống toàn "—" chỉ làm bảng rộng thêm
  const hasNotes = receipt.lines.some((line) => !!line.note);
  const columns: ColumnDef<ReceiptLineDto>[] = [
    { key: "sku", header: COL.sku, cell: (l) => code(l.sku, CELL.sku) },
    // Thùng là đơn vị kho làm việc → đứng trước; số cái chỉ để đối chiếu, chữ nhạt
    {
      key: "cartons",
      header: RECEIPT_CARTON_LABELS.column,
      cell: (l) => <LineCartonsCell line={l} />,
    },
    {
      key: "quantity",
      header: COL.quantity,
      align: "right",
      cell: (l) => <span className={CELL.number}>{formatNumber(l.quantity)}</span>,
    },
    { key: "lot", header: COL.lot, cell: (l) => code(l.lotNumber) },
    {
      key: "location",
      header: COL.location,
      cell: (l) => code(l.locationCode),
    },
    {
      key: "production",
      header: PROGRESS.header,
      align: "right",
      cell: (l) => <ProductionProgress line={l} />,
    },
    ...(hasNotes
      ? [
          {
            key: "note",
            header: COL.note,
            cell: (l: ReceiptLineDto) => <LineNoteCell note={l.note} />,
          },
        ]
      : []),
    ...(draft
      ? []
      : [
          {
            key: "putaway",
            header: COL.putaway,
            align: "right" as const,
            cell: (l: ReceiptLineDto) => <PutawayCell line={l} />,
          },
        ]),
  ];
  return (
    <DataTable
      data={receipt.lines}
      columns={columns}
      rowKey={(line) => line.id}
      rowHighlight={(line) => highlight.phaseOf(line.id)}
      emptyState={UI_LABELS.receipt.noCountLines}
      stickyHeader={receipt.lines.length > 10}
    />
  );
}
