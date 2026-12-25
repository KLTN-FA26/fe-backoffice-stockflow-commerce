"use client";

import { useState } from "react";
import { Undo2 } from "lucide-react";

import {
  ASSIGNMENT_LABELS,
  SALES_OWNER_CHANGE_REASON_LABELS,
} from "@/constants/labels-sales-owner";

import { formatDate } from "@/lib/format/date";

import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { DataTable } from "@/components/shared/DataTable";
import { DetailPanel } from "@/components/shared/DetailPanel";
import { PanelState } from "@/components/shared/PanelState";
import { rowActionsColumn } from "@/components/shared/RowActionsMenu";
import { CELL } from "@/components/shared/column-helpers";

import { transferErrorMessage } from "../errors";
import { useReturnTransferBatch } from "../mutations";
import { useTemporaryBatches } from "../queries";

import { TransferResultView } from "./TransferResultView";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { TransferBatch, TransferResult } from "../types";

const L = ASSIGNMENT_LABELS.batches;

const returnLabel = (batch: TransferBatch) => L.returnTo(batch.fromName ?? "Sale cũ");

function columns(onReturn: (batch: TransferBatch) => void, canUpdate: boolean) {
  const cols: ColumnDef<TransferBatch>[] = [
    { key: "from", header: L.columns.from, cell: (b) => b.fromName ?? "—" },
    { key: "to", header: L.columns.to, cell: (b) => (b.toNames ?? []).join(", ") || "—" },
    {
      key: "reason",
      header: L.columns.reason,
      cell: (b) => (b.reason ? SALES_OWNER_CHANGE_REASON_LABELS[b.reason] : "—"),
    },
    {
      key: "held",
      header: L.columns.held,
      align: "right",
      cell: (b) =>
        b.returnedAt ? (
          <span className={CELL.sub}>{L.returnedOn(formatDate(b.returnedAt))}</span>
        ) : (
          <span className={CELL.number}>{b.stillHeld ?? b.moved ?? "—"}</span>
        ),
    },
    {
      key: "createdAt",
      header: L.columns.createdAt,
      cell: (b) => <span className={CELL.date}>{b.createdAt ? formatDate(b.createdAt) : "—"}</span>,
    },
  ];
  return [
    ...cols,
    rowActionsColumn<TransferBatch>((batch) => ({
      label: L.rowActions(batch.fromName ?? "Sale cũ"),
      actions: [
        {
          label: returnLabel(batch),
          icon: Undo2,
          onSelect: () => onReturn(batch),
          disabled: !canUpdate || !!batch.returnedAt,
          hint: batch.returnedAt ? L.returnedOn(formatDate(batch.returnedAt)) : undefined,
        },
      ],
    })),
  ];
}

/**
 * Lô chuyển tạm (§10.1 nghỉ dài: "khi A đi làm lại, Manager trả lại đúng các khách đó trong một thao tác"). Khách của lô
 * đã bị chuyển tiếp vì lý do khác thì BE không tự trả, báo trong kết quả. Không có lô nào thì khối chỉ còn một dòng; BE
 * chưa liệt kê được lô, hoặc người xem không có quyền đọc lô, thì phần này ẩn. The BE keeps listing batches already given
 * back: they stand after the running ones, say so, and are not counted.
 */
export function TemporaryBatchesPanel({ canUpdate }: { canUpdate: boolean }) {
  const query = useTemporaryBatches(canUpdate);
  const returning = useReturnTransferBatch();
  const [target, setTarget] = useState<TransferBatch | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<TransferResult | null>(null);
  if (query.isError)
    return (
      <DetailPanel title={L.title}>
        <PanelState failed={L.loadFailed} empty={null} onRetry={() => void query.refetch()} />
      </DetailPanel>
    );
  if (!query.data) return null;
  const temporary = query.data.filter((b) => b.temporary !== false);
  const running = temporary.filter((b) => !b.returnedAt);
  const batches = [...running, ...temporary.filter((b) => b.returnedAt)];

  return (
    <>
      <DetailPanel
        title={L.title}
        count={running.length || undefined}
        description={running.length === 0 ? L.none : undefined}
        flush
      >
        {batches.length > 0 && (
          <DataTable
            data={batches}
            columns={columns((batch) => {
              setError(null);
              setResult(null);
              setTarget(batch);
            }, canUpdate)}
            rowKey={(b) => b.batchId}
          />
        )}
      </DetailPanel>
      <ConfirmDialog
        open={!!target}
        onOpenChange={(open) => !open && setTarget(null)}
        title={target ? returnLabel(target) : ""}
        description="Khách của lô còn ở người nhận sẽ về lại Sale cũ. Khách đã được chuyển tiếp vì lý do khác thì giữ nguyên."
        confirmLabel="Trả lại"
        cancelLabel={result ? L.close : undefined}
        variant="default"
        closeOnConfirm={false}
        loading={returning.isPending}
        confirmDisabled={!!result}
        error={result ? <TransferResultView result={result} returned /> : error}
        onConfirm={() =>
          target &&
          returning.mutate(target.batchId, {
            onSuccess: setResult,
            onError: (e) => setError(transferErrorMessage(e)),
          })
        }
      />
    </>
  );
}
