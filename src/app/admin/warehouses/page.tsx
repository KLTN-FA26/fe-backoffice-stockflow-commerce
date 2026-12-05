import { Suspense } from "react";

import { GoongMapKey } from "@/components/backoffice/GoongMapKey";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
import { WarehouseList } from "@/features/warehouse-map/components/WarehouseList";

export default function WarehousesPage() {
  return (
    <Suspense fallback={<PageSkeleton variant="list" />}>
      <GoongMapKey>
        <WarehouseList />
      </GoongMapKey>
    </Suspense>
  );
}
