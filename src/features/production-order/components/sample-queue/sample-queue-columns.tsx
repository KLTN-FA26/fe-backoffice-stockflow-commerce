"use client";

import Link from "next/link";

import { ADMIN_ROUTES, ORDER_PERMISSIONS, SAMPLE_QUEUE_LABELS } from "@/constants";
import { FINAL_ROUND_LABELS as F } from "@/constants/labels-final-round";

import { isLongWait, sampleQueueAction } from "@/features/production-order/sample-queue-selectors";
import { skuAnswer } from "@/features/production-order/sample-skus";

import { PermittedLink } from "@/components/backoffice/PermittedLink";
import {
  CELL,
  dateCell,
  EmptyCell,
  nameCell,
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
    <ul className="flex flex-col gap-1.5">
      {row.skus.map((sku) => {
        const answer = skuAnswer(sku.answer);
        return (
          <li key={sku.productionOrderLineId}>
            <span className={CELL.ref}>{sku.sku}</span>
            <span className="flex items-center gap-2">
              <ToneDot tone={answer.tone} label={answer.label} />
              {sku.hasMedia === false && (
                <span className="text-ink-secondary text-xs">{F.noMedia}</span>
              )}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/** Ngăn việc của đơn và đã chờ bao lâu (chỉ ở ngăn "Tất cả"); trạng thái lạ (BE thêm sau) → không đoán nhãn. */
function StateCell({ row }: { row: SampleQueueItem }) {
  return (
    <span className="flex flex-col gap-0.5">
      {row.state === "UNKNOWN" ? (
        <EmptyCell />
      ) : (
        <span className={CELL.name}>{Q.tabs[row.state]}</span>
      )}
      <WaitingCell row={row} />
    </span>
  );
}

function WaitingCell({ row }: { row: SampleQueueItem }) {
  if (isLongWait(row)) return <ToneDot tone="warning" label={Q.longWait(row.daysWaiting)} />;
  return <span className={CELL.date}>{Q.daysWaiting(row.daysWaiting)}</span>;
}

/**
 * Cột của "Việc mẫu in".
 * Thao tác trực tiếp (Tải mẫu vòng N) chỉ khi có `production-orders:UPDATE` — UI-only, BE kiểm lại.
 */
export function sampleQueueColumns({
  showState = false,
  canUpdate,
  onAction,
}: {
  /** Cột "Việc cần làm" thay cột "Đang chờ" (ngăn "Tất cả" trộn nhiều trạng thái). */
  showState?: boolean;
  canUpdate: boolean;
  onAction: (row: SampleQueueItem) => void;
}): ColumnDef<SampleQueueItem>[] {
  const columns: ColumnDef<SampleQueueItem>[] = [
    stackCell(
      "code",
      C.code,
      (row) => (
        <Link
          href={ADMIN_ROUTES.productionOrders.samples(row.productionOrderId)}
          className={`${CELL.code} hover:underline`}
          onClick={(event) => event.stopPropagation()}
        >
          {row.code}
        </Link>
      ),
      (row) =>
        row.orderNumber && (
          <PermittedLink
            permission={ORDER_PERMISSIONS.viewPage}
            href={ADMIN_ROUTES.orders.detail(row.salesOrderId)}
            className="text-accent-text font-mono hover:underline"
            plainClassName="font-mono"
            onClick={(event) => event.stopPropagation()}
          >
            {row.orderNumber}
          </PermittedLink>
        ),
    ),
    ...(showState
      ? [{ key: "state", header: C.state, cell: (row: SampleQueueItem) => <StateCell row={row} /> }]
      : []),
    {
      key: "customer",
      header: C.customer,
      className: "min-w-36 whitespace-normal",
      cell: (row) =>
        row.customerName ? <span className={CELL.name}>{row.customerName}</span> : <EmptyCell />,
    },
    {
      ...nameCell<SampleQueueItem>("workshop", C.workshop, (row) => row.workshopName),
      className: "min-w-32 whitespace-normal",
    },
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
      ? []
      : [
          {
            key: "waiting",
            header: C.waiting,
            cell: (row: SampleQueueItem) => <WaitingCell row={row} />,
          },
        ]),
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
        if (!action) return <EmptyCell />;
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
