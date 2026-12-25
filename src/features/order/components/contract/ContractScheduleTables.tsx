"use client";

import {
  CONTRACT_MILESTONE_LABELS,
  CONTRACT_MILESTONES,
  ORDER_INSTALLMENTS_LABELS,
} from "@/constants";
import { CONTRACT_SCHEDULE_LABELS } from "@/constants/labels-contract-schedule";
import { ORDER_CONTRACT_LABELS } from "@/constants/labels-order-contract";
import { formatDate, toLocalIsoDate } from "@/lib/format/date";
import { formatDeliveryWindow } from "@/lib/format/delivery-window";
import { DataTable } from "@/components/shared/DataTable";
import { DetailPanel } from "@/components/shared/DetailPanel";
import { CELL } from "@/components/shared/column-helpers";

import { figuresByContractSeq } from "../../installment-split";
import { dueRuleText } from "../../sales-contract-rules";
import { installmentDue } from "../../selectors";

import { BatchValueNote } from "./BatchValueNote";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { OrderInstallmentsSummary } from "../../installments-summary-api";
import type { SalesContract } from "../../sales-contract-schemas";

export type ContractInstallmentFigures = OrderInstallmentsSummary["installments"][number];

type Batch = SalesContract["deliverySchedule"][number];
type PlanEntry = SalesContract["paymentPlan"][number];

const T = ORDER_CONTRACT_LABELS.schedule;

function milestoneLabel(value: string): string {
  return (CONTRACT_MILESTONES as readonly string[]).includes(value)
    ? CONTRACT_MILESTONE_LABELS[value as (typeof CONTRACT_MILESTONES)[number]]
    : value;
}

function deliveryColumns(money: (amount: number) => string): ColumnDef<Batch>[] {
  return [
    { key: "seq", header: T.batch, className: `w-16 ${CELL.number}`, cell: (batch) => batch.seq },
    {
      key: "window",
      header: T.window,
      className: "min-w-40",
      cell: (batch) =>
        batch.windowStart
          ? formatDeliveryWindow(batch.windowStart, batch.windowEnd ?? batch.windowStart)
          : "—",
    },
    {
      key: "lines",
      header: CONTRACT_SCHEDULE_LABELS.lines,
      className: "min-w-72",
      cell: (batch) =>
        batch.lines.map((line) => (
          <div key={line.orderLineId}>
            <span className={`${CELL.text} tabular-nums`}>
              <span className={CELL.sku}>{line.sku ?? "—"}</span>
              {" · "}
              {CONTRACT_SCHEDULE_LABELS.lineQuantity(
                line.cartons,
                line.units.toLocaleString("vi-VN"),
              )}
            </span>
            {line.designName && <span className={`${CELL.sub} block`}>{line.designName}</span>}
          </div>
        )),
    },
    {
      key: "value",
      header: T.value,
      align: "right",
      className: `min-w-36 ${CELL.number}`,
      // S06-7: giá trị đợt chỉ gồm hàng nên khác tổng đơn — giải thích bằng (i) ở tiêu đề cột, không thêm chữ trên màn.
      headerFilter: <BatchValueNote />,
      cell: (batch) => money(batch.value),
    },
  ];
}

function paymentColumns({
  money,
  bySeq,
  paid,
  today,
}: {
  money: (amount: number) => string;
  bySeq: Map<number, ContractInstallmentFigures>;
  paid: boolean;
  today: string;
}): ColumnDef<PlanEntry>[] {
  const columns: (ColumnDef<PlanEntry> | false)[] = [
    { key: "seq", header: T.batch, className: `w-16 ${CELL.number}`, cell: (entry) => entry.seq },
    {
      key: "name",
      header: T.name,
      className: "min-w-40",
      cell: (entry) => <span className={CELL.name}>{entry.name}</span>,
    },
    {
      key: "milestone",
      header: T.milestone,
      className: "min-w-32",
      cell: (entry) => milestoneLabel(entry.milestone),
    },
    {
      key: "percent",
      header: T.percent,
      align: "right",
      className: CELL.number,
      cell: (entry) => (entry.percent != null ? `${entry.percent}%` : "—"),
    },
    {
      key: "amount",
      header: T.amount,
      align: "right",
      className: `min-w-36 ${CELL.number}`,
      cell: (entry) => money(entry.amount),
    },
    {
      key: "due",
      header: T.due,
      className: "min-w-36",
      cell: (entry) => {
        const installment = bySeq.get(entry.seq);
        // BO-UX-28: đã ký → ngày đến hạn thật (của đợt, hoặc R5-12 trên hợp đồng); chưa ký → quy tắc ra hạn.
        // The order's installment wins, but a field it leaves out keeps the contract's own value.
        const due = installmentDue(
          {
            ...installment,
            dueDate: installment?.dueDate ?? entry.dueDate,
            daysOverdue: installment?.daysOverdue ?? entry.daysOverdue,
          },
          today,
        );
        return (
          <>
            {due.dueDate ? (
              <span className={CELL.date}>{formatDate(due.dueDate)}</span>
            ) : (
              <span className={CELL.text}>{dueRuleText(entry)}</span>
            )}
            {due.daysOverdue > 0 && (
              <span className="text-danger block text-xs font-medium">
                {ORDER_INSTALLMENTS_LABELS.overdueDays(due.daysOverdue)}
              </span>
            )}
          </>
        );
      },
    },
    paid && {
      key: "paid",
      header: T.paid,
      align: "right",
      className: `min-w-36 ${CELL.number}`,
      cell: (entry) => {
        const installment = bySeq.get(entry.seq);
        if (!installment) return "—";
        return (
          <>
            {money(installment.paidAmount)}
            <span className="text-ink-secondary block text-xs font-normal">
              {T.remaining}{" "}
              {money(
                installment.outstanding ?? Math.max(0, installment.amount - installment.paidAmount),
              )}
            </span>
          </>
        );
      },
    },
    {
      key: "deliveryBatch",
      header: T.deliveryBatch,
      align: "right",
      className: CELL.number,
      cell: (entry) => entry.deliveryBatchSeq ?? "—",
    },
  ];
  return columns.filter((column): column is ColumnDef<PlanEntry> => column !== false);
}

/**
 * Lịch giao (đợt, cửa sổ, SKU × thùng = cái, giá trị đợt) và lịch thanh toán của hợp đồng — số của BE, bảng chuẩn
 * `DataTable` (cột số căn phải, tabular), mỗi bảng một mục có tiêu đề, không khung lồng khung (backoffice-erp-ui B14).
 * Lịch thanh toán ghi hạn trả thật khi đã có (hợp đồng đã ký), còn không thì quy tắc ra hạn ("Sau ký · 3 ngày").
 */
export function ContractScheduleTables({
  contract,
  money,
  installments,
  section,
}: {
  contract: SalesContract;
  money: (amount: number) => string;
  /** Các đợt thật của hợp đồng đã ký (khi người xem đọc được), để hiện đã thu / còn theo từng đợt. */
  installments?: readonly ContractInstallmentFigures[];
  section?: "delivery" | "payment";
}) {
  // P8 (BR-38): đợt gốc + đợt con "phần còn lại" cùng một dòng của lịch hợp đồng
  const bySeq = figuresByContractSeq(installments ?? []);
  const today = toLocalIsoDate(new Date().toISOString());
  return (
    <>
      {section !== "payment" && (
        <DetailPanel title={T.delivery} flush>
          <DataTable
            data={[...contract.deliverySchedule]}
            columns={deliveryColumns(money)}
            rowKey={(batch) => String(batch.seq)}
            pageSize={50}
          />
        </DetailPanel>
      )}
      {section !== "delivery" && (
        <DetailPanel title={T.payment} flush>
          <DataTable
            data={[...contract.paymentPlan]}
            columns={paymentColumns({ money, bySeq, paid: bySeq.size > 0, today })}
            rowKey={(entry) => String(entry.seq)}
            pageSize={50}
          />
        </DetailPanel>
      )}
    </>
  );
}
