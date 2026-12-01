"use client";

import { WAREHOUSE_LOCATION_LABELS as L } from "@/constants";
import { formatFixed, formatNumber } from "@/lib/format";

import type { LocationRow } from "@/features/warehouse-map/location-list-selectors";

const D = L.detail;
const H = L.column;
const NONE = "—";
/** Thể tích m³ ba số lẻ, kích thước hai số lẻ — như Bảng sức chứa (docs 06 §4.6). */
const M3_DIGITS = 3;
const M_DIGITS = 2;

const meters = (value: number | null) =>
  value === null ? NONE : `${formatFixed(value, M_DIGITS)} m`;

/**
 * Thông số vị trí từ layout bản đồ (docs 06) — danh sách nhãn / giá trị ở cột phải trang chi tiết. Bin có chiều cao lọt
 * tầng; khu vực không có sức chứa.
 */
export function LocationFacts({ row }: { row: LocationRow }) {
  const uses = [row.pickable && L.pickable, row.putawayTarget && L.putawayTarget].filter(Boolean);
  const facts: { label: string; value: string }[] = [
    { label: H.zone, value: row.zoneName ?? (row.kind === "bin" ? L.noZone : NONE) },
    { label: H.uses, value: uses.length > 0 ? uses.join(", ") : NONE },
    { label: D.availability, value: row.usable ? L.usable : L.notUsable },
    {
      label: D.size,
      value:
        row.width === null || row.length === null
          ? NONE
          : `${meters(row.width)} × ${meters(row.length)}`,
    },
    ...(row.kind === "bin" ? [{ label: D.usableHeight, value: meters(row.usableHeight) }] : []),
    {
      label: H.capacity,
      value:
        row.capacityM3 !== null
          ? formatFixed(row.capacityM3, M3_DIGITS)
          : row.kind === "area"
            ? L.noCapacity
            : NONE,
    },
    { label: H.maxWeight, value: row.maxWeightKg === null ? NONE : formatNumber(row.maxWeightKg) },
  ];
  return (
    <dl aria-label={D.facts} className="m-0 divide-y divide-(--table-line)">
      {facts.map((fact) => (
        <div key={fact.label} className="flex items-baseline justify-between gap-4 py-2">
          <dt className="text-ink-tertiary shrink-0 text-xs">{fact.label}</dt>
          <dd className="text-ink-primary m-0 min-w-0 text-right text-[0.8125rem] font-medium tabular-nums">
            {fact.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}
