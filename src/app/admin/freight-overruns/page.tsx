import { Suspense } from "react";

import { FreightOverrunList } from "@/features/freight-overrun";

import { PageSkeleton } from "@/components/shared/PageSkeleton";

/** Duyệt giá xe vượt ngân sách (VC-12) — quyền `fulfillment-freight-overruns:READ` do `FreightOverrunList` kiểm. */
export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton variant="list" />}>
      <FreightOverrunList />
    </Suspense>
  );
}
