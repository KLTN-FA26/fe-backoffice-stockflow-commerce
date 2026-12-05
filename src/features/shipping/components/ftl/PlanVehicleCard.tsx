import Link from "next/link";

import {
  ADMIN_ROUTES,
  LOAD_PLAN_PERMISSIONS,
  UI_LABELS,
  VEHICLE_TYPE_PERMISSIONS,
} from "@/constants";
import { useCan } from "@/lib/auth";
import { vehicleTypeName } from "@/lib/domain/vehicle-type-name";
import { formatNumber } from "@/lib/format/number";
import { useVehicleTypeOptions } from "@/features/shipping/vehicle-type-options";

import { InfoItem, MONO } from "../primitives";
import { formatBoxSize } from "./LoadVehicleSpec";

import type { ReactNode } from "react";
import type { Load } from "@/features/shipping/types";

const F = UI_LABELS.shipping.ftl;

/**
 * Khe "sơ đồ xếp xe" của khối xe: ảnh nhỏ tĩnh + số kiện / % lấp đầy / khối lượng, bấm mở sơ đồ chi tiết (`href`). Hàm vì
 * `features/shipping` không import `features/load-planning` (feature-architecture): lớp ghép `components/backoffice` nối vào.
 * Chỉ được gọi khi người xem có `fulfillment-load-plans:READ` và chuyến là một xe của kế hoạch.
 */
export type LoadLayoutSlot = (props: {
  loadPlanId: string;
  vehicleSeq: number;
  href: string;
}) => ReactNode;

/**
 * Xe của kế hoạch xếp xe mà chuyến nguyên xe thuộc về: mã kế hoạch, số xe, loại xe; bên phải là ảnh nhỏ sơ đồ xếp (khe
 * `layoutSlot`). Kiện trên chuyến do kế hoạch xếp nên lô không thêm / bớt tay (BE 409 LOAD_MANAGED_BY_PLAN) — muốn bớt lô dùng
 * "Gỡ lô khỏi xe". Mã kế hoạch liên kết sang chi tiết kế hoạch (PR F4).
 */
export function PlanVehicleCard({ load, layoutSlot }: { load: Load; layoutSlot?: LoadLayoutSlot }) {
  // Tên loại xe cho người đọc (R3); không đọc được danh mục (thiếu quyền) thì còn mã
  const types = useVehicleTypeOptions(useCan(VEHICLE_TYPE_PERMISSIONS.read));
  const type = types.data?.find((t) => t.code === load.vehicleTypeCode);
  // Sơ đồ cần `fulfillment-load-plans:READ` (cùng quyền của trang sơ đồ xếp xe). UI-only — Backend phải re-check.
  const canViewLayout = useCan(LOAD_PLAN_PERMISSIONS.read);
  const layout =
    layoutSlot && canViewLayout && load.loadPlanId && load.vehicleSeq != null
      ? layoutSlot({
          loadPlanId: load.loadPlanId,
          vehicleSeq: load.vehicleSeq,
          href: ADMIN_ROUTES.loadPlans.print(load.loadPlanId, load.vehicleSeq),
        })
      : null;
  return (
    <section className="border-border-default bg-bg-surface rounded-[var(--card-radius)] border p-[var(--card-pad)]">
      <h2 className="text-ink-primary mb-3 text-[0.9375rem] font-semibold">{F.planCard}</h2>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="grid min-w-0 flex-1 grid-cols-2 gap-3 md:grid-cols-3">
          <InfoItem
            label={F.planCode}
            value={
              load.loadPlanId && load.loadPlanCode ? (
                <Link
                  href={ADMIN_ROUTES.loadPlans.detail(load.loadPlanId)}
                  className="text-accent-text hover:underline"
                >
                  {load.loadPlanCode}
                </Link>
              ) : (
                (load.loadPlanCode ?? "—")
              )
            }
            mono
          />
          <InfoItem
            label={F.vehicleSeq}
            value={load.vehicleSeq != null ? <span className={MONO}>{load.vehicleSeq}</span> : "—"}
          />
          <InfoItem
            label={F.vehicleType}
            value={
              type ? (
                <span title={type.code}>{vehicleTypeName(type)}</span>
              ) : (
                (load.vehicleTypeCode ?? "—")
              )
            }
            mono={!type}
          />
          {/* Thùng xe + tải trọng của kế hoạch, chỉ đọc (NC-1b) */}
          {load.vehicle && (
            <>
              <InfoItem label={F.vehicleSpec.box} value={formatBoxSize(load.vehicle)} mono />
              <InfoItem
                label={F.vehicleSpec.payload}
                value={
                  load.vehicle.maxPayloadKg != null
                    ? `${formatNumber(load.vehicle.maxPayloadKg)} ${F.vehicleSpec.kg}`
                    : "—"
                }
                mono={load.vehicle.maxPayloadKg != null}
              />
            </>
          )}
        </div>
        {layout}
      </div>
    </section>
  );
}
