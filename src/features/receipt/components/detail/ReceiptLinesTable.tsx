"use client";

import { RECEIPT_CARTON_LABELS, UI_LABELS } from "@/constants";
import { useRowHighlight } from "@/hooks/use-row-highlight";
import { formatNumber } from "@/lib/format/number";
import { putawayCartons } from "@/features/receipt/carton-selectors";
import { DataTable } from "@/components/shared/DataTable";

import { LineCartonsCell } from "../cartons/LineCartonsCell";
import { LineNoteCell } from "./LineNoteCell";

import type { GoodsReceipt, ReceiptLineDto } from "@/features/receipt/types";
import type { ColumnDef } from "@/components/shared/DataTable";

const PROGRESS = UI_LABELS.receipt.productionProgress;
const COL = UI_LABELS.receipt.lineColumn;
const FIELD = UI_LABELS.receipt.field;
const MONO = "font-[family-name:var(--font-mono)] whitespace-nowrap";
const NUM = "font-[family-name:var(--font-mono)] tabular-nums whitespace-nowrap";

/** Chờ cất: số thùng trước (kho cất theo thùng), số cái nhạt bên dưới; dòng không có cỡ thùng chỉ hiện số cái. */
function PutawayCell({ line }: { line: ReceiptLineDto }) {
  const pieces = FIELD.pieceCount(formatNumber(line.quantityForPutaway));
  const split = putawayCartons(line);
  if (!split) return <span className={NUM}>{pieces}</span>;
  return (
    <span className="flex flex-col items-end">
      <span className={`text-ink-primary font-medium ${NUM}`}>
        {FIELD.cartonCount(formatNumber(split.cartons))}
        {split.loose > 0 && ` + ${FIELD.pieceCount(formatNumber(split.loose))}`}
      </span>
      <span className={`text-ink-tertiary text-xs ${NUM}`}>{pieces}</span>
    </span>
  );
}

/**
 * 4A-5: thùng của dòng so với dòng Đơn sản xuất — đã nhận / đặt, phiếu này, còn lại. Phiếu nháp: `remaining` =
 * đặt − đã nhận − phiếu này, nên phải hiện cả phần của phiếu này thì ba số mới cộng khớp.
 */
function ProductionProgress({ line }: { line: ReceiptLineDto }) {
  const p = line.production;
  if (!p) return <span className="text-ink-tertiary">—</span>;
  return (
    <div className={NUM}>
      <div className="text-ink-primary">
        {PROGRESS.cartonsOfOrdered(p.receivedCartons, p.orderedCartons)}
      </div>
      <div className="text-ink-tertiary text-xs">{PROGRESS.thisReceipt(p.thisReceiptCartons)}</div>
      <div className="text-ink-tertiary text-xs">{PROGRESS.remaining(p.remainingCartons)}</div>
    </div>
  );
}

const dash = (value: string | null | undefined) => value ?? "—";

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
    { key: "sku", header: COL.sku, cell: (l) => <span className={MONO}>{dash(l.sku)}</span> },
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
      cell: (l) => <span className={`text-ink-tertiary ${NUM}`}>{formatNumber(l.quantity)}</span>,
    },
    { key: "lot", header: COL.lot, cell: (l) => <span className={MONO}>{dash(l.lotNumber)}</span> },
    {
      key: "location",
      header: COL.location,
      cell: (l) => <span className={MONO}>{dash(l.locationCode)}</span>,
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
