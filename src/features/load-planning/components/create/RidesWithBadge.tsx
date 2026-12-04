import { LOAD_PLAN_RIDE_LABELS } from "@/constants";
import { codesOf } from "@/features/load-planning/ride-together";
import { Badge } from "@/components/ui/badge";

import type { CandidateShipment } from "@/features/load-planning/plan-types";

/**
 * Huy hiệu "Đi cùng {mã}" trên dòng lô chờ xuất (D58 §2.H): lô chở hàng giao lại kèm đợt sau ↔ lô của đợt. Chọn dòng có
 * huy hiệu thì các lô đi cùng được chọn theo (`companionsToAdd`). Lô không có cờ → không vẽ gì.
 */
export function RidesWithBadge({
  candidate,
  allShipments,
}: {
  candidate: CandidateShipment;
  allShipments: readonly CandidateShipment[];
}) {
  if (candidate.ridesWithShipmentIds.length === 0) return null;
  const codes = codesOf(candidate.ridesWithShipmentIds, allShipments).join(", ");
  return (
    <Badge variant="outline" className="ml-2 font-sans" title={LOAD_PLAN_RIDE_LABELS.autoSelected}>
      {LOAD_PLAN_RIDE_LABELS.ridesWith(codes || "—")}
    </Badge>
  );
}
