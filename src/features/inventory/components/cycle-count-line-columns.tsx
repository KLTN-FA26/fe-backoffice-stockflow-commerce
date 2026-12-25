"use client";

import { CheckCircle2, Circle, XCircle } from "lucide-react";
import Link from "next/link";

import { CYCLE_COUNT_LABELS, CYCLE_COUNT_LINE_STATE } from "@/constants/cycle-count";
import { INVENTORY_ROUTES } from "@/constants/inventory";
import { ADMIN_ROUTES, WORKSPACE_PATHS } from "@/constants/routes";

import { CELL, refCell, textCell } from "@/components/shared/column-helpers";
import { StatusDot } from "@/components/shared/StatusDot";
import { Checkbox } from "@/components/ui/checkbox";

import { cartonLocationHref } from "../carton-selectors";
import { lineState, lineVariance } from "../cycle-count-selectors";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { CycleCountLine } from "../cycle-count-types";

const L = CYCLE_COUNT_LABELS;
const STATE_VIEW = {
  [CYCLE_COUNT_LINE_STATE.PENDING]: { icon: Circle, tone: "text-ink-tertiary" },
  [CYCLE_COUNT_LINE_STATE.PRESENT]: { icon: CheckCircle2, tone: "text-positive" },
  [CYCLE_COUNT_LINE_STATE.MISSING]: { icon: XCircle, tone: "text-danger" },
} as const;
const VARIANCE_LABEL = {
  shortage: L.shortage,
  surplus: L.surplus,
  none: L.noVariance,
} as const;

export interface LineColumnOptions {
  /** Mã kho = prefix tab "Kho": vị trí / LPN mở trang chi tiết trong tab của kho đó. */
  warehouseCode: string | null | undefined;
  /** Sổ sách chỉ có khi người xem được thấy (docs 20 BR-07) — cột ẩn đi khi phiếu kiểm mù với người đếm. */
  showBooks: boolean;
  showAdjustments: boolean;
  /** Người đếm còn đếm được (phiếu mở + quyền UPDATE): hiện nút "Không thấy". */
  canCount: boolean;
  busyLineId: string | null;
  onMissing: (line: CycleCountLine) => void;
  onFound: (line: CycleCountLine) => void;
  /** Đếm lại: chỉ dòng có điều chỉnh bị từ chối được chọn. */
  recount: { enabled: boolean; selectable: ReadonlySet<string>; selected: ReadonlySet<string> };
  onToggleRecount: (line: CycleCountLine) => void;
}

export function buildLineColumns(options: LineColumnOptions): ColumnDef<CycleCountLine>[] {
  const columns: ColumnDef<CycleCountLine>[] = [];
  if (options.recount.enabled) {
    columns.push({
      key: "recount",
      header: L.recountColumn,
      cell: (line) =>
        options.recount.selectable.has(line.id) ? (
          <Checkbox
            aria-label={L.recountPick(line.lpn ?? line.locationCode)}
            checked={options.recount.selected.has(line.id)}
            onCheckedChange={() => options.onToggleRecount(line)}
          />
        ) : null,
    });
  }
  columns.push(
    {
      key: "location",
      header: L.location,
      cell: (line) => {
        const href = cartonLocationHref(options.warehouseCode, line.locationCode);
        return href ? (
          <Link href={href} className={`${CELL.code} hover:underline`}>
            {line.locationCode}
          </Link>
        ) : (
          <span className={CELL.ref}>{line.locationCode ?? L.missing}</span>
        );
      },
    },
    {
      key: "lpn",
      header: L.lpn,
      cell: (line) =>
        line.lpn ? (
          <Link
            href={
              options.warehouseCode
                ? ADMIN_ROUTES.warehouseMap.page(
                    options.warehouseCode,
                    WORKSPACE_PATHS.cartonDetail(line.lpn),
                  )
                : INVENTORY_ROUTES.carton(line.lpn)
            }
            className={`${CELL.code} hover:underline`}
          >
            {line.lpn}
          </Link>
        ) : (
          <span className={CELL.empty}>{L.missing}</span>
        ),
    },
    refCell<CycleCountLine>("sku", L.sku, (line) => line.sku),
    refCell<CycleCountLine>("lot", L.lot, (line) => line.lotNumber),
    {
      key: "counted",
      header: L.counted,
      cell: (line) => {
        const state = lineState(line);
        const { icon: Icon, tone } = STATE_VIEW[state];
        return (
          <span className="flex flex-col gap-0.5">
            <span
              className={`inline-flex items-center gap-1.5 text-[0.8125rem] font-medium ${tone}`}
            >
              <Icon className="size-4" aria-hidden />
              {L.lineState[state]}
              {line.recountRequired && (
                <span className="text-ink-tertiary">({L.recountRequired})</span>
              )}
            </span>
            {/* Issue #286: tên người đếm BE kèm dòng (`countedByName`) */}
            {line.countedByName && (
              <span className={`${CELL.sub} max-w-36 whitespace-normal`}>
                {L.countedBy(line.countedByName)}
              </span>
            )}
          </span>
        );
      },
    },
  );
  if (options.showBooks) {
    columns.push(
      textCell<CycleCountLine>("booked", L.booked, (line) =>
        line.booked == null ? "" : line.booked ? L.bookedYes : L.bookedNo,
      ),
      textCell<CycleCountLine>("variance", L.variance, (line) => {
        const variance = lineVariance(line);
        return variance ? VARIANCE_LABEL[variance] : "";
      }),
    );
  }
  if (options.showAdjustments) {
    columns.push({
      key: "adjustments",
      header: L.adjustment,
      cell: (line) => (
        <div className="flex flex-col gap-1">
          {(line.adjustments ?? []).map((adjustment) => (
            <span key={adjustment.id} className="flex flex-col items-start gap-0.5">
              <Link
                href={INVENTORY_ROUTES.adjustment(adjustment.id)}
                className={`${CELL.code} hover:underline`}
              >
                {adjustment.number}
              </Link>
              <StatusDot domain="stock" status={adjustment.status} />
            </span>
          ))}
        </div>
      ),
    });
  }
  if (options.canCount) {
    columns.push({
      key: "actions",
      header: L.actions,
      align: "right",
      className: "w-20",
      cell: (line) => (
        // pr-3.5 bù cho `pr-0` mà TableCell shadcn đặt khi ô có checkbox — để ô tick nằm đúng giữa cột
        <span className="flex items-center justify-center gap-2 pr-3.5">
          {/* Tick = thùng có mặt (docs 20 §4.2 b4): gửi `found: true` kèm LPN của dòng. Bỏ tick = không thấy
              (`found: false`) — BE không có "chưa đếm" lại (`found` bắt buộc), nhưng cho đếm lại khi phiếu còn mở. */}
          <Checkbox
            aria-label={L.checkFor(line.lpn ?? line.locationCode)}
            checked={line.found === true}
            // Một dòng đang gửi thì khoá mọi ô — tick dòng khác lúc đó sẽ bị bỏ qua, và gửi song song có thể về sai thứ tự
            disabled={!line.lpn || options.busyLineId !== null}
            onCheckedChange={(checked) =>
              checked ? options.onFound(line) : options.onMissing(line)
            }
          />
        </span>
      ),
    });
  }
  return columns;
}
