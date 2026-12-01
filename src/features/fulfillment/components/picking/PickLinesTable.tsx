"use client";

import { cn } from "cn";

import { PICK_LINE_LABELS, PICK_LINE_STATUS, PUT_BACK_LABELS } from "@/constants";
import { isConfirmableLine } from "@/features/fulfillment/pick-line-lifecycle";
import { StatusDot } from "@/components/shared/StatusDot";
import { Button } from "@/components/ui/button";

import { MONO, NUM } from "../primitives";

import type { PickLine } from "@/features/fulfillment/types";
import type { ReactNode } from "react";

const L = PICK_LINE_LABELS;
const COL = L.column;
// px-2: bảng nằm trong cột trái hẹp của màn lấy hàng; px-3 làm nút ở cột cuối ("Bù thùng") bị cắt mép ở 1280 px
const TH = "text-ink-secondary px-2 py-2 text-left text-xs font-medium";
const TD = "px-2 py-2 text-[0.8125rem]";

/** Id của hàng trong bảng — lộ trình cuộn tới dòng của điểm dừng vừa bấm. */
export const pickLineRowId = (lineId: string) => `pick-line-${lineId}`;

/**
 * Bảng dòng lấy hàng theo lộ trình (mã vị trí rồi SKU — mỗi dòng một thùng LPN); dòng đang làm có `aria-current`,
 * dòng Open có nút Chọn. Cột SL thiếu chỉ hiện khi có dòng báo thiếu (kèm lý do); dòng Staged nói thùng đang ở khu chờ
 * xuất nào; `lineAction` thêm thao tác cuối dòng (vd phân bổ lại dòng thiếu).
 */
export function PickLinesTable({
  lines,
  activeLineId,
  onSelect,
  canSelect,
  lineAction,
  highlightLineIds = [],
}: {
  lines: readonly PickLine[];
  /** Dòng của điểm dừng đang chọn trong lộ trình. */
  highlightLineIds?: readonly string[];
  activeLineId: string | undefined;
  onSelect: (lineId: string) => void;
  canSelect: boolean;
  lineAction?: (line: PickLine) => ReactNode;
}) {
  const hasShort = lines.some((line) => line.shortQty > 0);
  const actions = lines.map((line) => lineAction?.(line) ?? null);
  const hasActionColumn = canSelect || actions.some(Boolean);
  return (
    <div className="border-border-default bg-bg-surface overflow-x-auto rounded-[var(--r-sm)] border">
      <table className="w-full">
        <caption className="sr-only">{L.sectionTitle}</caption>
        <thead className="bg-bg-subtle border-border-default border-b">
          <tr>
            <th scope="col" className={TH}>
              {COL.sequence}
            </th>
            <th scope="col" className={TH}>
              {COL.location}
            </th>
            <th scope="col" className={TH}>
              {COL.lpn}
            </th>
            <th scope="col" className={TH}>
              {COL.skuLot}
            </th>
            <th scope="col" className={`${TH} text-right`}>
              {COL.allocated}
            </th>
            <th scope="col" className={`${TH} text-right`}>
              {COL.picked}
            </th>
            {hasShort && (
              <th scope="col" className={`${TH} text-right`}>
                {L.shortColumn}
              </th>
            )}
            <th scope="col" className={TH}>
              {COL.status}
            </th>
            {hasActionColumn && <th scope="col" className={TH} aria-label={L.select} />}
          </tr>
        </thead>
        <tbody>
          {lines.map((line, index) => {
            const active = line.lineId === activeLineId;
            const highlighted = highlightLineIds.includes(line.lineId);
            return (
              <tr
                key={line.lineId}
                id={pickLineRowId(line.lineId)}
                aria-current={active ? "true" : undefined}
                data-highlighted={highlighted || undefined}
                className={cn(
                  "border-border-default border-b last:border-b-0",
                  // Một nền duy nhất: `cn` chỉ nối class, hai class nền thì màu phụ thuộc thứ tự CSS
                  highlighted ? "bg-dot-info/10" : active && "bg-bg-muted",
                )}
              >
                <td className={`${TD} text-ink-tertiary tabular-nums`}>{line.sequenceNo}</td>
                <td className={`${TD} text-ink-primary ${MONO}`}>{line.locationCode}</td>
                <td className={`${TD} text-ink-primary ${MONO}`}>{line.lpn ?? "—"}</td>
                <td className={TD}>
                  <span className={`text-ink-primary ${MONO}`}>{line.sku}</span>
                  {line.lotNumber && (
                    <span className="text-ink-tertiary block text-xs">{L.lot(line.lotNumber)}</span>
                  )}
                </td>
                <td className={`${TD} text-ink-primary ${NUM}`}>{line.allocatedQty}</td>
                <td className={`${TD} text-ink-primary ${NUM}`}>{line.pickedQty}</td>
                {hasShort && (
                  <td className={`${TD} text-ink-primary ${NUM}`}>{line.shortQty || "—"}</td>
                )}
                <td className={TD}>
                  <StatusDot domain="pick" status={line.status} />
                  {line.status === PICK_LINE_STATUS.STAGED && line.stagedLocationCode && (
                    <span className="text-ink-tertiary block text-xs">
                      {L.stagedAt(line.stagedLocationCode)}
                    </span>
                  )}
                  {line.status === PICK_LINE_STATUS.SHORT && line.shortReason && (
                    <span className="text-ink-tertiary block text-xs">
                      {L.shortReasons[line.shortReason]}
                    </span>
                  )}
                  {(line.status === PICK_LINE_STATUS.PICKED ||
                    line.status === PICK_LINE_STATUS.PUT_BACK) &&
                    line.removalReason === "DAMAGED" && (
                      <span className="text-ink-tertiary block text-xs">{L.removedDamaged}</span>
                    )}
                  {line.status === PICK_LINE_STATUS.PUT_BACK && line.putBackLocationCode && (
                    <span className="text-ink-tertiary block text-xs">
                      {PUT_BACK_LABELS.returnedTo(line.putBackQty, line.putBackLocationCode)}
                    </span>
                  )}
                </td>
                {hasActionColumn && (
                  <td className={`${TD} text-right whitespace-nowrap`}>
                    {canSelect && isConfirmableLine(line) && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="xs"
                        aria-label={L.selectLine(line.sequenceNo)}
                        onClick={() => onSelect(line.lineId)}
                        className="text-accent rounded-[var(--r-sm)]"
                      >
                        {L.select}
                      </Button>
                    )}
                    {actions[index]}
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
