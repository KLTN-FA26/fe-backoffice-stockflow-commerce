/**
 * Shipping — hàm thuần của kết quả giao từng thùng và sự cố vận chuyển (docs 09 §4.3 bước 2, 4, 9; BR-52, BR-53).
 */

import { DAMAGE_REFUSAL_REASONS } from "@/constants";

import type { DeliveryResult } from "@/constants";

interface CartonLike {
  packageId: string;
  outcome: string;
  refusalReason?: string | null;
}

interface IncidentLike {
  packageIds: readonly string[];
}

/**
 * Lệnh có phần từng thùng không: đã giao có ngoại lệ, hoặc giao thất bại vì khách từ chối (`REFUSED` — ghi lý do từng thùng,
 * §4.3 bước 4). Giao đủ và các lý do thất bại khác không gửi thùng.
 */
export function needsCartons(
  result: DeliveryResult | undefined,
  failureReason: string | undefined,
): boolean {
  return (
    result === "DELIVERED_WITH_EXCEPTIONS" || (result === "FAILED" && failureReason === "REFUSED")
  );
}

/** BR-53: thùng thiếu, hoặc bị từ chối vì hư bên ngoài (ướt / rách / móp), phải có sự cố vận chuyển. */
export function needsIncident(carton: CartonLike): boolean {
  if (carton.outcome === "MISSING") return true;
  return (
    carton.outcome === "REFUSED" && DAMAGE_REFUSAL_REASONS.includes(carton.refusalReason ?? "")
  );
}

/** Thùng cần sự cố mà chưa nằm trong sự cố nào của lệnh, cũng chưa có trong sự cố chưa huỷ đã ghi. Giữ thứ tự thùng. */
export function uncoveredIncidentPackages(
  cartons: readonly CartonLike[],
  incidents: readonly IncidentLike[],
  covered: readonly string[] = [],
): string[] {
  const inDrafts = new Set(incidents.flatMap((incident) => incident.packageIds));
  return cartons
    .filter(needsIncident)
    .map((carton) => carton.packageId)
    .filter((id) => !inDrafts.has(id) && !covered.includes(id));
}

/** Thùng đã nằm trong sự cố chưa huỷ của chuyến (BE chấp nhận thay cho sự cố mới). */
export function activeIncidentPackageIds(
  incidents: readonly { cancelledAt?: string | null; packages: readonly { packageId: string }[] }[],
): string[] {
  return incidents
    .filter((incident) => !incident.cancelledAt)
    .flatMap((incident) => incident.packages.map((pkg) => pkg.packageId));
}

/** Đếm nhận / từ chối / thiếu để tóm tắt trong hộp thoại. */
export function cartonTally(cartons: readonly CartonLike[]) {
  const countOf = (outcome: string) => cartons.filter((c) => c.outcome === outcome).length;
  return {
    received: countOf("RECEIVED"),
    refused: countOf("REFUSED"),
    missing: countOf("MISSING"),
  };
}

/** Thùng của các lô trên chuyến → lô của nó (sự cố rời gửi `shipmentId` khi mọi thùng cùng một lô). */
export function shipmentByPackage(
  shipments: readonly { shipmentId: string; packages: readonly { packageId: string }[] }[],
): Map<string, string> {
  return new Map(
    shipments.flatMap((shipment) =>
      shipment.packages.map((pkg) => [pkg.packageId, shipment.shipmentId] as const),
    ),
  );
}

/**
 * Đổi kết quả thì đổi theo các thùng (§4.3 bước 4): khách từ chối cả lô (giao thất bại, `REFUSED`) → mọi thùng "Từ chối"; quay
 * về có ngoại lệ khi mọi thùng đang "Từ chối" → về "Nhận". Không cần đổi → `null`.
 */
export function syncedCartonOutcomes<T extends { outcome: string }>(
  result: DeliveryResult | undefined,
  failureReason: string | undefined,
  cartons: readonly T[],
): T[] | null {
  const refuseAll = result === "FAILED" && failureReason === "REFUSED";
  const resetAll =
    result === "DELIVERED_WITH_EXCEPTIONS" &&
    cartons.length > 0 &&
    cartons.every((c) => c.outcome === "REFUSED");
  if (!refuseAll && !resetAll) return null;
  const outcome = refuseAll ? "REFUSED" : "RECEIVED";
  return cartons.map((c) => ({ ...c, outcome }));
}

/** Sự cố nháp điền sẵn các thùng còn thiếu sự cố (BR-53): toàn thùng thiếu → "Mất hàng", còn lại "Hư hàng". */
export function incidentDraftFor(uncovered: readonly string[], cartons: readonly CartonLike[]) {
  const missingOnly = uncovered.every(
    (id) => cartons.find((c) => c.packageId === id)?.outcome === "MISSING",
  );
  return {
    type: uncovered.length > 0 && missingOnly ? ("LOST" as const) : ("DAMAGED" as const),
    cause: "",
    packageIds: [...uncovered],
    photoUploadIds: [] as string[],
  };
}

/** Mã thùng theo id, mọi lô trên chuyến — câu lỗi nêu mã thùng, không UUID. */
export function tripCartonLabels(load: {
  shipments: readonly { packages: readonly { packageId: string; labelCode: string }[] }[];
}): Map<string, string> {
  return new Map(
    load.shipments.flatMap((s) => s.packages.map((p) => [p.packageId, p.labelCode] as const)),
  );
}
