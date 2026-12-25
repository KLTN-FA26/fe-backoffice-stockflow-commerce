"use client";

import Link from "next/link";
import { Eye } from "lucide-react";

import {
  enumLabel,
  INVENTORY_LABELS,
  INVENTORY_ROUTES,
  stockStatusDisplay,
} from "@/constants/inventory";
import { STOCK_ADJUSTMENT_STATUS } from "@/constants/statuses";
import {
  CELL,
  dateCell,
  EmptyCell,
  numberCell,
  refCell,
  StackText,
  statusCell,
  textCell,
} from "@/components/shared/column-helpers";
import { rowActionsColumn } from "@/components/shared/RowActionsMenu";
import { StatusDot } from "@/components/shared/StatusDot";

import { adjustmentReasonLabel, formatAdjustmentDelta, movementTypeLabel } from "../selectors";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { RowAction } from "@/components/shared/RowActionsMenu";
import type { StockAdjustment, StockMovement } from "../types";

const L = INVENTORY_LABELS;

/** Phiếu chờ duyệt = row "cần chú ý" (data-table-mode-a) — gắn `data-flagged`, không tô viền. */
export const isPendingAdjustment = (row: StockAdjustment) =>
  row.status === STOCK_ADJUSTMENT_STATUS.PENDING_APPROVAL;

/** Cột bảng phiếu điều chỉnh tồn — chuẩn ô bảng Mode A (column-helpers). */
export function buildAdjustmentColumns(handlers?: {
  /** Bấm mã phiếu / "Xem chi tiết" → mở modal tại chỗ, không sang trang chi tiết. */
  onView: (row: StockAdjustment) => void;
  /** Thao tác duyệt của dòng (Duyệt / Từ chối / Rút) — theo `allowedAdjustmentActions`. */
  rowActions: (row: StockAdjustment) => RowAction[];
}): ColumnDef<StockAdjustment>[] {
  return [
    {
      key: "number",
      header: L.adjustmentNumber,
      cell: (row) => (
        <Link
          href={INVENTORY_ROUTES.adjustment(row.adjustmentId)}
          className={`${CELL.code} hover:underline`}
          onClick={(event) => {
            event.stopPropagation();
            if (!handlers) return;
            event.preventDefault();
            handlers.onView(row);
          }}
        >
          {row.number}
        </Link>
      ),
    },
    statusCell<StockAdjustment>("status", L.status, (row) => row.status, "stock"),
    {
      key: "sku",
      header: L.sku,
      cell: (row) => <span className={CELL.sku}>{row.sku}</span>,
    },
    refCell<StockAdjustment>("location", L.location, (row) => row.locationCode),
    dateCell<StockAdjustment>("requestedAt", L.requestedAt, (row) => row.requestedAt, {
      withTime: true,
    }),
    {
      key: "direction",
      header: L.adjustmentDelta,
      align: "right",
      cell: (row) => <span className={CELL.number}>{formatAdjustmentDelta(row)}</span>,
    },
    textCell<StockAdjustment>("reason", L.reason, (row) => adjustmentReasonLabel(row.reason)),
    // "Thao tác" — MỘT nút "⋯" (backoffice-erp-ui A6); không nằm trong "Ẩn hiện cột"
    rowActionsColumn<StockAdjustment>((row) => ({
      label: `Thao tác — ${row.number}`,
      actions: [
        handlers
          ? { label: L.viewDetail, icon: Eye, onSelect: () => handlers.onView(row) }
          : { label: L.viewDetail, icon: Eye, href: INVENTORY_ROUTES.adjustment(row.adjustmentId) },
        ...(handlers?.rowActions(row) ?? []),
      ],
    })),
  ];
}

/**
 * Cột sổ biến động tồn — chỉ đọc, không có trang chi tiết nên không có cột hành động. Lô nằm dưới mã thùng, nơi đi và nơi
 * đến chung một cột: bảng vừa màn 1440 không phải kéo ngang.
 */
export function buildMovementColumns(): ColumnDef<StockMovement>[] {
  return [
    dateCell<StockMovement>("occurredAt", L.occurredAt, (row) => row.occurredAt, {
      withTime: true,
    }),
    textCell<StockMovement>("type", L.movementType, (row) => movementTypeLabel(row.type), {
      color: "primary",
    }),
    {
      key: "sku",
      header: L.sku,
      cell: (row) => <span className={CELL.sku}>{row.sku}</span>,
    },
    { key: "lpn", header: L.lpnLot, cell: (row) => <MovementCarton row={row} /> },
    { key: "location", header: L.location, cell: (row) => <MovementPlace row={row} /> },
    { key: "status", header: L.status, cell: (row) => <MovementStatus row={row} /> },
    numberCell<StockMovement>("quantity", L.quantity, (row) => row.quantity),
    textCell<StockMovement>("reference", L.reference, (row) =>
      enumLabel(L.movementReferenceLabel, row.referenceType),
    ),
    textCell<StockMovement>("reason", L.reason, (row) => row.reason ?? ""),
    {
      key: "actor",
      header: L.actor,
      className: "min-w-28 whitespace-normal",
      cell: (row) => <MovementActor row={row} />,
    },
  ];
}

/** Mặc định ẩn hai cột ít đọc: chứng từ nguồn đã rõ từ loại biến động, lý do chỉ có ở dòng điều chỉnh. */
const HIDDEN_BY_DEFAULT: readonly string[] = ["reference", "reason"];

/** Khoá cột và cột hiện mặc định của một bảng sổ kho — dùng với `useColumnVisibility`. */
export function movementColumnConfig(columns: readonly ColumnDef<StockMovement>[]) {
  const keys = columns.map((column) => column.key);
  return {
    keys,
    options: {
      defaults: keys.filter((key) => !HIDDEN_BY_DEFAULT.includes(key)),
      // Thời điểm + SKU định danh dòng sổ (không có trang chi tiết) — luôn hiện
      locked: ["occurredAt", "sku"],
      // Ghép từ hai cột "Từ" / "Đến": bản lưu trên máy từ trước chưa biết cột này
      added: ["location"],
    },
  };
}

/** Mã thùng mở trang thùng; lô ở dòng dưới. */
function MovementCarton({ row }: { row: StockMovement }) {
  return (
    <StackText
      main={
        row.lpn && (
          <Link
            href={INVENTORY_ROUTES.carton(row.lpn)}
            className={`${CELL.code} hover:underline`}
            onClick={(event) => event.stopPropagation()}
          >
            {row.lpn}
          </Link>
        )
      }
      sub={row.lotNumber && <span className="font-mono">{row.lotNumber}</span>}
    />
  );
}

/** Nơi đi, dưới là "→ nơi đến"; dòng chỉ có một phía (nhập, lấy hàng) hoặc hai phía trùng nhau thì một dòng. */
function MovementPlace({ row }: { row: StockMovement }) {
  const { fromLocation: from, toLocation: to } = row;
  if (!from && !to) return <EmptyCell />;
  return (
    <span className={`${CELL.sku} flex flex-col gap-0.5 whitespace-nowrap`}>
      {from && <span>{from}</span>}
      {to && to !== from && (
        <span>
          <span className="text-ink-tertiary">{L.statusTransition}</span> {to}
        </span>
      )}
    </span>
  );
}

/**
 * Người làm của dòng sổ (issue #286): tên BE kèm cạnh id; dòng không có người là do hệ thống. Dòng điều chỉnh kèm thêm
 * người đề nghị và — chênh lệch kiểm kê — người đếm. Không có tên thì "—", không hiện id người dùng.
 */
function MovementActor({ row }: { row: StockMovement }) {
  const main = row.actorName ?? (row.actorId ? L.missing : L.systemActor);
  return (
    <span className="flex flex-col">
      <span className={CELL.text}>{main}</span>
      {row.requestedByName && (
        <span className="text-ink-tertiary text-xs">{L.requestedByLine(row.requestedByName)}</span>
      )}
      {row.countedByName && (
        <span className="text-ink-tertiary text-xs">{L.countedByLine(row.countedByName)}</span>
      )}
    </span>
  );
}

/** Một trạng thái tồn: chấm màu theo tone (`StatusDot`) + chữ tiếng Việt; mã lạ hiện nguyên văn. */
function StockStatusDot({ status }: { status: string }) {
  return (
    <StatusDot
      domain="stock"
      status={stockStatusDisplay(status)}
      label={enumLabel(L.stockStatusLabel, status)}
    />
  );
}

/** Trạng thái tồn của dòng sổ: đổi trạng thái (vd quét hết hạn) → "Khả dụng", dưới là "→ Hết hạn"; không thì phía đã biết. */
function MovementStatus({ row }: { row: StockMovement }) {
  const { status, toStatus } = row;
  if (status && toStatus && status !== toStatus)
    return (
      <span className="flex flex-col gap-0.5 whitespace-nowrap">
        <StockStatusDot status={status} />
        <span className="inline-flex items-center gap-1.5">
          <span className="text-ink-tertiary">{L.statusTransition}</span>
          <StockStatusDot status={toStatus} />
        </span>
      </span>
    );
  const one = status || toStatus;
  return one ? <StockStatusDot status={one} /> : <EmptyCell />;
}
