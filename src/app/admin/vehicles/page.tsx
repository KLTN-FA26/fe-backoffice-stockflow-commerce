import { Suspense } from "react";

import { PageSkeleton } from "@/components/shared/PageSkeleton";
import { VehicleList } from "@/features/vehicle/components/VehicleList";

export default function VehiclesPage() {
  return (
    <Suspense fallback={<PageSkeleton variant="list" />}>
      <VehicleList />
    </Suspense>
  );
}
