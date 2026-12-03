import { Suspense } from "react";

import { OrderListPageSkeleton, ReleasableBatchList } from "@/features/order";

export default function ReleasableBatchesPage() {
  return (
    <Suspense fallback={<OrderListPageSkeleton />}>
      <ReleasableBatchList />
    </Suspense>
  );
}
