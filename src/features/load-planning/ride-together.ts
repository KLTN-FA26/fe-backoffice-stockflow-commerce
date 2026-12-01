/**
 * Lô phải đi cùng xe (D58 §2.H; BE `ridesWithShipmentIds` trên ứng viên, lô của kế hoạch và lô của chuyến). Hàng giao lại
 * kèm đợt sau ("rider") phải đi trong CÙNG kế hoạch với đợt đó, trên MỘT xe đang chở lô của đợt; đợt được trải nhiều xe.
 * Cờ hai chiều: rider → các lô của đợt; lô của đợt → các rider. Selector THUẦN — BE kiểm lại khi xác nhận kế hoạch và khi
 * bàn giao (409 DELIVERY_FAILURE_REDELIVERY_NOT_TOGETHER); FE chỉ chọn giúp và cảnh báo sớm.
 */

import type { CandidateShipment, PlanDetail } from "./plan-types";

type Ride = { shipmentId: string; code: string; ridesWithShipmentIds: readonly string[] };

/** Mã các lô theo id (theo thứ tự id); id không có trong danh sách → bỏ (không hiện UUID). */
export function codesOf(ids: readonly string[], shipments: readonly Ride[]): string[] {
  const byId = new Map(shipments.map((shipment) => [shipment.shipmentId, shipment.code]));
  return ids.flatMap((id) => {
    const code = byId.get(id);
    return code ? [code] : [];
  });
}

/**
 * Chọn MỘT lô có cờ đi cùng → các lô đi cùng (có trong ứng viên, chưa chọn) cần chọn theo. Bỏ chọn, hoặc lô không cờ →
 * rỗng (bỏ chọn không kéo theo: cảnh báo ở `missingCompanions`).
 */
export function companionsToAdd(
  candidates: readonly CandidateShipment[],
  selected: ReadonlySet<string>,
  shipmentId: string,
): string[] {
  if (selected.has(shipmentId)) return [];
  const known = new Set(candidates.map((candidate) => candidate.shipmentId));
  const shipment = candidates.find((candidate) => candidate.shipmentId === shipmentId);
  return (shipment?.ridesWithShipmentIds ?? []).filter((id) => known.has(id) && !selected.has(id));
}

/** Lô đang chọn mà KHÔNG có lô đi cùng nào được chọn (theo ứng viên) — xác nhận kế hoạch sẽ bị từ chối. */
export function missingCompanions(
  candidates: readonly CandidateShipment[],
  selected: ReadonlySet<string>,
): { code: string; companions: string[] }[] {
  return candidates
    .filter(
      (candidate) =>
        selected.has(candidate.shipmentId) &&
        candidate.ridesWithShipmentIds.length > 0 &&
        !candidate.ridesWithShipmentIds.some((id) => selected.has(id)),
    )
    .map((candidate) => ({
      code: candidate.code,
      companions: codesOf(candidate.ridesWithShipmentIds, candidates),
    }));
}

export interface RideWarning {
  kind: "not-in-plan" | "apart";
  code: string;
  companions: string[];
}

/** Xe (theo `seq`) chứa ít nhất một kiện đã xếp của mỗi lô. */
function vehiclesByShipment(plan: Pick<PlanDetail, "packages">): Map<string, Set<number>> {
  const result = new Map<string, Set<number>>();
  for (const parcel of plan.packages) {
    if (parcel.vehicleSeq == null) continue;
    const seqs = result.get(parcel.shipmentId) ?? new Set<number>();
    seqs.add(parcel.vehicleSeq);
    result.set(parcel.shipmentId, seqs);
  }
  return result;
}

/**
 * Cảnh báo trên chi tiết kế hoạch (§2.H):
 * - `not-in-plan`: lô có cờ mà không lô đi cùng nào nằm trong kế hoạch;
 * - `apart`: kế hoạch đã xếp xe mà lô không chung xe nào với lô đi cùng. Vì cờ hai chiều và đợt được trải nhiều xe, một
 *   lô của đợt nằm xe khác rider là HỢP LỆ khi rider đã đi chung xe với lô khác của đợt — nên chỉ cảnh báo khi có lô đi
 *   cùng cũng đang lỡ (cặp thật sự tách rời), không cảnh báo nhầm khi đợt trải hai xe.
 */
export function planRideWarnings(plan: Pick<PlanDetail, "shipments" | "packages">): RideWarning[] {
  const inPlan = new Set(plan.shipments.map((shipment) => shipment.shipmentId));
  const vehicles = vehiclesByShipment(plan);
  const placed = vehicles.size > 0;
  const together = (shipmentId: string, ids: readonly string[]) => {
    const own = vehicles.get(shipmentId);
    return ids.some((id) => [...(vehicles.get(id) ?? [])].some((seq) => own?.has(seq)));
  };
  const satisfied = (shipment: Ride) =>
    shipment.ridesWithShipmentIds.length === 0 ||
    together(shipment.shipmentId, shipment.ridesWithShipmentIds);
  const byId = new Map(plan.shipments.map((shipment) => [shipment.shipmentId, shipment]));
  const warnings: RideWarning[] = [];
  for (const shipment of plan.shipments) {
    const rides = shipment.ridesWithShipmentIds;
    if (rides.length === 0) continue;
    const companions = codesOf(rides, plan.shipments);
    if (!rides.some((id) => inPlan.has(id))) {
      warnings.push({ kind: "not-in-plan", code: shipment.code, companions });
      continue;
    }
    if (!placed || satisfied(shipment)) continue;
    const companionLost = rides.some((id) => {
      const companion = byId.get(id);
      return companion !== undefined && !satisfied(companion);
    });
    if (companionLost) warnings.push({ kind: "apart", code: shipment.code, companions });
  }
  return warnings;
}
