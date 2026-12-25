"use client";

import { Package, X } from "lucide-react";

import { PUTAWAY_TRIP_LABELS } from "@/constants";
import { holdExpired } from "@/features/putaway/trip-selectors";

import { CodeText } from "@/components/shared/CodeText";
import { CELL } from "@/components/shared/column-helpers";
import { StatusDot } from "@/components/shared/StatusDot";
import { Button } from "@/components/ui/button";

import type { PutawayTripCarton } from "@/features/putaway/types";

const L = PUTAWAY_TRIP_LABELS.cart;

/**
 * Thùng trên xe lúc xếp xe (LOADING) dạng danh sách hàng kiểu Vercel: không header cột, mỗi thùng một hàng (icon · LPN ·
 * SKU · lô · trạng thái · X bỏ khỏi xe). Khung cao theo số thùng.
 */
export function TripCartList({
  cartons,
  onUnload,
  unloadPending = false,
}: {
  cartons: readonly PutawayTripCarton[];
  onUnload?: (lpn: string) => void;
  unloadPending?: boolean;
}) {
  // Ô kệ chỉ có sau "Bắt đầu đi cất" — lúc xếp xe cột luôn trống nên ẩn
  const hasBin = cartons.some((c) => c.assignedLocationCode);
  return (
    <section
      aria-label={L.title}
      className="border-border-default bg-bg-surface flex min-h-0 flex-col overflow-hidden rounded-(--section-radius) border shadow-(--card-shadow)"
    >
      {cartons.length === 0 ? (
        <p className="text-ink-tertiary m-auto p-6 text-center text-[0.8125rem]">{L.empty}</p>
      ) : (
        <ul className="divide-y divide-(--table-line) overflow-y-auto">
          {cartons.map((c) => (
            <li
              key={c.putawayTaskId}
              className="hover:bg-bg-muted/40 flex items-center gap-4 px-4 py-3"
            >
              <span
                aria-hidden
                className="bg-bg-subtle text-ink-primary grid size-8 shrink-0 place-items-center rounded-[var(--r-md)]"
              >
                <Package className="size-3.5" />
              </span>
              <span className={`${CELL.sku} w-48 shrink-0 truncate`}>{c.lpn}</span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className={`${CELL.ref} [overflow-wrap:anywhere]`}>{c.sku}</span>
                {c.lotNumber && (
                  <span className="text-ink-tertiary text-xs">
                    <CodeText>{L.lot(c.lotNumber)}</CodeText>
                  </span>
                )}
              </span>
              {hasBin && (
                <span className="flex w-36 shrink-0 flex-col">
                  <span className={CELL.ref}>{c.assignedLocationCode ?? "—"}</span>
                  {holdExpired(c) && (
                    <span className="text-warning-ink text-xs">{L.holdExpired}</span>
                  )}
                </span>
              )}
              <span className="w-28 shrink-0">
                <StatusDot domain="move" status={c.status} size="sm" />
              </span>
              {onUnload && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={L.unload(c.lpn)}
                  title={L.unload(c.lpn)}
                  disabled={unloadPending}
                  onClick={() => onUnload(c.lpn)}
                  className="text-ink-secondary hover:text-danger"
                >
                  <X className="size-4" />
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
