"use client";

import { UI_LABELS } from "@/constants";

import { fleetTypeLabel, groupFleetByWarehouse } from "@/features/vehicle/selectors";
import { useVehicleFleet } from "@/features/vehicle/queries";

import { Alert } from "@/components/shared/Alert";
import { Skeleton } from "@/components/ui/skeleton";

const F = UI_LABELS.vehicle.fleet;

/**
 * "Kho nào có xe nào" (docs 09 BR-48): mỗi kho một thẻ, tổng Sẵn sàng / Bảo dưỡng / Ngưng và số xe từng loại. Bấm một kho
 * lọc bảng theo kho đó. Chỉ xe Sẵn sàng được kế hoạch xếp xe của kho tính (BR-12). BE đã giới hạn theo kho của người xem.
 */
export function VehicleFleetSummary({
  selectedWarehouseId,
  onSelectWarehouse,
}: {
  selectedWarehouseId: string | null;
  onSelectWarehouse: (warehouseId: string | null) => void;
}) {
  const fleet = useVehicleFleet(undefined);
  if (fleet.isPending) return <Skeleton className="mb-3 h-24 w-full" />;
  if (fleet.isError)
    return (
      <Alert tone="warning" className="mb-3">
        {F.loadFailed}
      </Alert>
    );
  const warehouses = groupFleetByWarehouse(fleet.data);
  return (
    <section aria-label={F.title} className="mb-3">
      <p className="text-ink-secondary mb-2 text-xs">{F.description}</p>
      {warehouses.length === 0 ? (
        <p className="text-ink-tertiary text-[0.8125rem]">{F.empty}</p>
      ) : (
        <ul className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
          {warehouses.map((w) => {
            const selected = w.warehouseId === selectedWarehouseId;
            return (
              <li key={w.warehouseId}>
                <button
                  type="button"
                  aria-pressed={selected}
                  onClick={() => onSelectWarehouse(selected ? null : w.warehouseId)}
                  className={`bg-bg-surface border-border-default hover:bg-bg-muted/50 focus-visible:ring-brand/30 w-full rounded-(--card-radius) border p-3 text-left shadow-(--card-shadow) focus-visible:ring-2 focus-visible:outline-none ${selected ? "border-brand" : ""}`}
                >
                  <span className="text-ink-primary block truncate text-[0.8125rem] font-semibold">
                    {w.label}
                  </span>
                  <span className="text-ink-secondary mt-1 block text-xs tabular-nums">
                    {F.available} {w.available} · {F.maintenance} {w.maintenance} · {F.inactive}{" "}
                    {w.inactive}
                  </span>
                  <span className="text-ink-tertiary mt-1 block font-mono text-xs break-words tabular-nums">
                    {w.types
                      .map(
                        (t) =>
                          `${fleetTypeLabel(t)} ${t.available}/${t.available + t.maintenance + t.inactive}`,
                      )
                      .join(" · ")}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
