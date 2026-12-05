import { Suspense } from "react";

import { VehicleCostDrillList } from "@/features/reporting";
import { PageSkeleton } from "@/components/shared/PageSkeleton";

/** Chi trả thuê xe: chuyến đã bàn giao trong kỳ (`?from=&to=`) — quyền do `VehicleCostDrillList` kiểm. */
export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton variant="list" />}>
      <VehicleCostDrillList />
    </Suspense>
  );
}
