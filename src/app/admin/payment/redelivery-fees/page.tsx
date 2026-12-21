import { Suspense } from "react";

import { OrderListPageSkeleton, RedeliveryFeeList } from "@/features/order";

/** Phí giao lại chờ Kế toán nhập (HOP-DONG-API-L6 §D) — quyền `sales-redelivery-fees:READ` do `RedeliveryFeeList` kiểm. */
export default function RedeliveryFeesPage() {
  return (
    <Suspense fallback={<OrderListPageSkeleton />}>
      <RedeliveryFeeList />
    </Suspense>
  );
}
