import { Suspense } from "react";

import { WorkshopList } from "@/features/workshop/components/WorkshopList";
import { PageSkeleton } from "@/components/shared/PageSkeleton";

export default function WorkshopsPage() {
  return (
    <Suspense fallback={<PageSkeleton variant="list" />}>
      <WorkshopList />
    </Suspense>
  );
}
