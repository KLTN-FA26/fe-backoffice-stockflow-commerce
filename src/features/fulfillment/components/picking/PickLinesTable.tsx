"use client";

import Link from "next/link";

import { PICK_LINE_LABELS, PICK_LINE_STATUS, PUT_BACK_LABELS, WORKSPACE_PATHS } from "@/constants";
import { useWorkspaceHref } from "@/lib/workspace";
import { isConfirmableLine } from "@/features/fulfillment/pick-line-lifecycle";
import { CodeText } from "@/components/shared/CodeText";
import { withHeaderFilters } from "@/components/shared/ColumnHeaderFilter";
import { DataTable } from "@/components/shared/DataTable";
import { StatusDot } from "@/components/shared/StatusDot";
import { CELL, EmptyCell } from "@/components/shared/column-helpers";

import { LINK, MONO } from "../primitives";
import { usePickLineHeaderFilters } from "./PickLineHeaderFilters";

import type { PickLine } from "@/features/fulfillment/types";
import type { ColumnDef } from "@/components/shared/DataTable";
import type { ReactNode } from "react";

const L = PICK_LINE_LABELS;
const COL = L.column;
const NOTE = "text-ink-tertiary block text-xs";

/** Id của hàng trong bảng — lộ trình cuộn tới dòng của điểm dừng vừa bấm. */
export const pickLineRowId = (lineId: string) => `pick-line-${lineId}`;

function StatusCell({ line }: { line: PickLine }) {
  return (
    <>
      <StatusDot domain="pick" status={line.status} />
      {line.status === PICK_LINE_STATUS.STAGED && line.stagedLocationCode && (
        <span className={NOTE}>{L.stagedAt(line.stagedLocationCode)}</span>
      )}
      {line.status === PICK_LINE_STATUS.SHORT && line.shortReason && (
        <span className={NOTE}>{L.shortReasons[line.shortReason]}</span>
      )}
      {(line.status === PICK_LINE_STATUS.PICKED || line.status === PICK_LINE_STATUS.PUT_BACK) &&
        line.removalReason === "DAMAGED" && <span className={NOTE}>{L.removedDamaged}</span>}
      {line.status === PICK_LINE_STATUS.PUT_BACK && line.putBackLocationCode && (
        <span className={NOTE}>
          {PUT_BACK_LABELS.returnedTo(line.putBackQty, line.putBackLocationCode)}
        </span>
      )}
    </>
  );
}

/**
 * Bảng dòng lấy hàng theo lộ trình (mã vị trí rồi SKU — mỗi dòng một thùng LPN). Ô tick bên trái chọn các thùng sẽ lấy
 * trước (chỉ dòng còn mở). Cột SL thiếu chỉ hiện khi có dòng báo thiếu; `lineAction` thêm thao tác cuối dòng
 * (vd phân bổ lại dòng thiếu).
 */
export function PickLinesTable({
  lines,
  canSelect,
  selectedIds,
  onSelectionChange,
  lineAction,
}: {
  lines: readonly PickLine[];
  canSelect: boolean;
  selectedIds: ReadonlySet<string>;
  onSelectionChange: (ids: Set<string>) => void;
  lineAction?: (line: PickLine) => ReactNode;
}) {
  const { rows, headerFilters, emptyState } = usePickLineHeaderFilters(lines);
  // Vị trí / LPN dẫn sang trang chi tiết trong tab của kho đang làm
  const href = useWorkspaceHref();
  const hasShort = lines.some((line) => line.shortQty > 0);
  const hasAction = !!lineAction && lines.some((line) => lineAction(line));
  const columns: ColumnDef<PickLine>[] = [
    {
      key: "location",
      header: COL.location,
      className: MONO,
      cell: (line) => (
        <Link href={href(WORKSPACE_PATHS.locationDetail(line.locationCode))} className={LINK}>
          {line.locationCode}
        </Link>
      ),
    },
    {
      key: "lpn",
      header: COL.lpn,
      className: MONO,
      cell: (line) =>
        line.lpn ? (
          <Link href={href(WORKSPACE_PATHS.cartonDetail(line.lpn))} className={LINK}>
            {line.lpn}
          </Link>
        ) : (
          "—"
        ),
    },
    {
      key: "sku",
      header: COL.skuLot,
      cell: (line) => (
        <>
          <span className={CELL.sku}>{line.sku}</span>
          {line.lotNumber && (
            <span className={NOTE}>
              <CodeText>{L.lot(line.lotNumber)}</CodeText>
            </span>
          )}
        </>
      ),
    },
    ...(hasShort
      ? [
          {
            key: "short",
            header: L.shortColumn,
            align: "right",
            cell: (line) =>
              line.shortQty ? <span className={CELL.number}>{line.shortQty}</span> : <EmptyCell />,
          } satisfies ColumnDef<PickLine>,
        ]
      : []),
    { key: "status", header: COL.status, cell: (line) => <StatusCell line={line} /> },
    ...(hasAction
      ? [
          {
            key: "actions",
            header: L.actionsColumn,
            align: "center",
            cell: (line) => (
              <div className="flex items-center justify-center gap-2">{lineAction?.(line)}</div>
            ),
          } satisfies ColumnDef<PickLine>,
        ]
      : []),
  ];

  return (
    <DataTable
      data={rows}
      columns={withHeaderFilters(columns, headerFilters)}
      emptyState={emptyState}
      rowKey={(line) => line.lineId}
      label={L.sectionTitle}
      selectable={canSelect && lines.some(isConfirmableLine)}
      canSelectRow={isConfirmableLine}
      selectedKeys={new Set(selectedIds)}
      onSelectionChange={onSelectionChange}
      pageSize={50}
      dense
    />
  );
}
