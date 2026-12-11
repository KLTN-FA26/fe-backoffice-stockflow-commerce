import { Suspense } from "react";

import { PageSkeleton } from "@/components/shared/PageSkeleton";
import { DriverList } from "@/features/driver/components/DriverList";

export default function DriversPage() {
  return (
    <Suspense fallback={<PageSkeleton variant="list" />}>
      <DriverList />
    </Suspense>
  );
}
