import { Suspense } from "react";

import { OrderListPageSkeleton, RedeliveryRefundList } from "@/features/order";

/** Phí giao lại phải hoàn tay (D58 §2.L) — quyền `sales-orders:READ` do `RedeliveryRefundList` kiểm. */
export default function RedeliveryRefundsPage() {
  return (
    <Suspense fallback={<OrderListPageSkeleton />}>
      <RedeliveryRefundList />
    </Suspense>
  );
}
