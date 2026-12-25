"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarClock, Eye, Truck } from "lucide-react";

import {
  ADMIN_ROUTES,
  LOAD_PLAN_COLUMNS as C,
  LOAD_PLAN_MODE_LABELS,
  LOAD_PLAN_PERMISSIONS,
  LOAD_PLAN_STATUS,
  LOAD_PLAN_STATUS_LABELS,
  UI_LABELS,
} from "@/constants";
import { usePermissionChecker } from "@/lib/auth";
import { formatNumber } from "@/lib/format";
import { usePlanStep } from "@/features/load-planning/mutations";
import { loadPlanStatusTone } from "@/features/load-planning/plan-selectors";
import { CELL, dateCell, ToneDot, textCell } from "@/components/shared/column-helpers";
import { RowActionsMenu } from "@/components/shared/RowActionsMenu";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { PlanRow } from "@/features/load-planning/plan-types";

const col = UI_LABELS.loadPlan.column;

const numberColumn = (
  key: string,
  header: string,
  pick: (row: PlanRow) => number,
): ColumnDef<PlanRow> => ({
  key,
  header,
  align: "right",
  cell: (row) => <span className={CELL.number}>{formatNumber(pick(row))}</span>,
});

/**
 * Menu "⋯" cuối dòng (backoffice-erp-ui mục 6): xem chi tiết; "Tính xếp xe" cho bản nháp khi có `:UPDATE` (cùng bước
 * `calculate` của trang chi tiết, gửi `version` của dòng; xong mở kế hoạch — lỗi cũng mở kế hoạch, nơi hiện thông báo);
 * "Mở chuyến xe" khi kế hoạch đã chốt / xuất xe và có xe (mỗi xe là một chuyến) — danh sách chuyến lọc theo mã kế
 * hoạch (BE `search` khớp mã kế hoạch).
 */
function PlanRowActions({ row }: { row: PlanRow }) {
  const router = useRouter();
  const can = usePermissionChecker();
  const step = usePlanStep();
  const detail = ADMIN_ROUTES.loadPlans.detail(row.loadPlanId);
  const canCalculate = row.status === LOAD_PLAN_STATUS.DRAFT && can(LOAD_PLAN_PERMISSIONS.update);
  const hasLoads =
    (row.status === LOAD_PLAN_STATUS.CONFIRMED || row.status === LOAD_PLAN_STATUS.DISPATCHED) &&
    row.vehicleCount > 0;
  return (
    <RowActionsMenu
      label={`${col.actions} — ${row.code}`}
      actions={[
        { label: col.viewDetail, icon: Eye, href: detail },
        ...(canCalculate
          ? [
              {
                label: col.calculate,
                icon: CalendarClock,
                disabled: step.isPending,
                hint: step.isPending ? col.calculating : undefined,
                onSelect: () =>
                  step.mutate(
                    { kind: "calculate", loadPlanId: row.loadPlanId, expectedVersion: row.version },
                    { onSettled: () => router.push(detail) },
                  ),
              },
            ]
          : []),
        ...(hasLoads
          ? [
              {
                label: col.openLoad,
                icon: Truck,
                href: `${ADMIN_ROUTES.loads.list}?q=${encodeURIComponent(row.code)}`,
              },
            ]
          : []),
      ]}
    />
  );
}

/** Cột bảng kế hoạch (BE `LoadPlans.PlanRow`): mã mono, trạng thái chấm màu, số liệu căn phải. */
export function buildLoadPlanColumns(): ColumnDef<PlanRow>[] {
  return [
    {
      key: C.CODE,
      header: col.code,
      cell: (row) => (
        <Link
          href={ADMIN_ROUTES.loadPlans.detail(row.loadPlanId)}
          className={`${CELL.code} hover:underline`}
          onClick={(event) => event.stopPropagation()}
        >
          {row.code}
        </Link>
      ),
    },
    {
      key: C.STATUS,
      header: col.status,
      cell: (row) => (
        <ToneDot
          tone={loadPlanStatusTone(row.status)}
          label={LOAD_PLAN_STATUS_LABELS[row.status]}
        />
      ),
    },
    textCell<PlanRow>(C.MODE, col.mode, (row) => LOAD_PLAN_MODE_LABELS[row.selectionMode]),
    numberColumn(C.SHIPMENTS, col.shipments, (row) => row.shipmentCount),
    numberColumn(C.VEHICLES, col.vehicles, (row) => row.vehicleCount),
    numberColumn(C.PACKAGES, col.packages, (row) => row.packageCount),
    numberColumn(C.UNPLACED, col.unplaced, (row) => row.unplacedCount),
    dateCell<PlanRow>(C.CREATED_AT, col.createdAt, (row) => row.createdAt, { withTime: true }),
    {
      key: C.ACTIONS,
      header: col.actions,
      align: "right",
      className: "w-20",
      cell: (row) => <PlanRowActions row={row} />,
    },
  ];
}
