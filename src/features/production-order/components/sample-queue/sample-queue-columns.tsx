"use client";

import { SAMPLE_QUEUE_LABELS } from "@/constants";
import { FINAL_ROUND_LABELS as F } from "@/constants/labels-final-round";

import { isLongWait, sampleQueueAction } from "@/features/production-order/sample-queue-selectors";
import { skuAnswer } from "@/features/production-order/sample-skus";

import {
  CELL,
  dateCell,
  EmptyCell,
  refCell,
  stackCell,
  ToneDot,
} from "@/components/shared/column-helpers";
import { Button } from "@/components/ui/button";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { SampleQueueItem } from "@/features/production-order/sample-queue-schemas";

const Q = SAMPLE_QUEUE_LABELS;
const C = Q.columns;

/** SKU của vòng gần nhất kèm câu trả lời; chưa có vòng → số SKU của đơn. */
function SkusCell({ row }: { row: SampleQueueItem }) {
  if (row.skus.length === 0) return <span className={CELL.text}>{Q.skuCount(row.skuCount)}</span>;
  return (
    <ul className="flex flex-col gap-0.5">
      {row.skus.map((sku) => {
        const answer = skuAnswer(sku.answer);
        return (
          <li key={sku.productionOrderLineId} className="flex items-center gap-2">
            <span className={CELL.ref}>{sku.sku}</span>
            <ToneDot tone={answer.tone} label={answer.label} />
            {sku.hasMedia === false && (
              <span className="text-ink-secondary text-xs">{F.noMedia}</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** Ngăn việc của đơn (chỉ cột của ngăn "Tất cả"); trạng thái lạ (BE thêm sau) → ô trống, không đoán nhãn. */
function StateCell({ row }: { row: SampleQueueItem }) {
  if (row.state === "UNKNOWN") return <EmptyCell />;
  return <span className={CELL.text}>{Q.tabs[row.state]}</span>;
}

function WaitingCell({ row }: { row: SampleQueueItem }) {
  if (isLongWait(row)) return <ToneDot tone="warning" label={Q.longWait(row.daysWaiting)} />;
  return <span className={CELL.date}>{Q.daysWaiting(row.daysWaiting)}</span>;
}

/**
 * Cột của "Việc mẫu in". Đơn vị sản xuất khi BE trả tên (`showProducer`): BE gửi `producerName` cho người có
 * `production-dispatch:READ` hoặc `procurement-goods-receipts:CREATE` (`ProductionOrderController.Shown`), bỏ trường
 * với người khác — cột theo dữ liệu, không đoán lại quyền.
 * Thao tác trực tiếp (Mở vòng 1 / Mở vòng N) chỉ khi có `production-orders:UPDATE` — UI-only, BE kiểm lại.
 */
export function sampleQueueColumns({
  showProducer,
  showState = false,
  canUpdate,
  onAction,
}: {
  showProducer: boolean;
  /** Thêm cột "Việc cần làm" (ngăn "Tất cả" trộn nhiều trạng thái). */
  showState?: boolean;
  canUpdate: boolean;
  onAction: (row: SampleQueueItem) => void;
}): ColumnDef<SampleQueueItem>[] {
  const columns: ColumnDef<SampleQueueItem>[] = [
    stackCell(
      "code",
      C.code,
      (row) => row.code,
      (row) => row.orderNumber ?? null,
      { mono: true },
    ),
    {
      key: "customer",
      header: C.customer,
      cell: (row) =>
        row.customerName ? <span className={CELL.name}>{row.customerName}</span> : <EmptyCell />,
    },
    ...(showProducer
      ? [refCell<SampleQueueItem>("producer", C.producer, (r) => r.producerName)]
      : []),
    dateCell("needBy", C.needBy, (row) => row.needByDate),
    {
      key: "round",
      header: C.round,
      cell: (row) => (
        <span className={CELL.text}>{row.roundNo ? Q.roundNo(row.roundNo) : Q.noRound}</span>
      ),
    },
    { key: "skus", header: C.skus, cell: (row) => <SkusCell row={row} /> },
    ...(showState
      ? [{ key: "state", header: C.state, cell: (row: SampleQueueItem) => <StateCell row={row} /> }]
      : []),
    { key: "waiting", header: C.waiting, cell: (row) => <WaitingCell row={row} /> },
  ];
  if (!canUpdate) return columns;
  return [
    ...columns,
    {
      key: "actions",
      header: C.actions,
      align: "right",
      cell: (row) => {
        const action = sampleQueueAction(row);
        if (!action) return null;
        return (
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-label={Q.rowAction(action.label, row.code)}
            // Không mở chi tiết khi bấm nút của dòng
            onClick={(event) => {
              event.stopPropagation();
              onAction(row);
            }}
          >
            {action.label}
          </Button>
        );
      },
    },
  ];
}
