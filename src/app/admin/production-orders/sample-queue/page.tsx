import { Suspense } from "react";

import { SampleQueuePage } from "@/features/production-order/components/sample-queue/SampleQueuePage";
import { PageSkeleton } from "@/components/shared/PageSkeleton";

/** "Việc mẫu in" (D137) — quyền do `SampleQueuePage` kiểm. */
export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton variant="list" />}>
      <SampleQueuePage />
    </Suspense>
  );
}
