import { Suspense } from "react";

import { OrderListPageSkeleton, ShortfallCardList } from "@/features/order";

export default function ShortfallCardsPage() {
  return (
    <Suspense fallback={<OrderListPageSkeleton />}>
      <ShortfallCardList />
    </Suspense>
  );
}
