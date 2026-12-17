import { Suspense } from "react";

import { PlateSetList } from "@/features/plate-set";
import { PageSkeleton } from "@/components/shared/PageSkeleton";

export default function PlateSetsPage() {
  return (
    <Suspense fallback={<PageSkeleton variant="list" />}>
      <PlateSetList />
    </Suspense>
  );
}
