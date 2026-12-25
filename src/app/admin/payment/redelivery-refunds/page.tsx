import { Suspense } from "react";

import { OrderListPageSkeleton } from "@/features/order";
import { RedeliveryRefundPage } from "@/components/backoffice/RedeliveryRefundPage";

/** Phí giao lại phải hoàn (D58 §2.L): `RedeliveryRefundList` kiểm quyền xem và quyền ghi. */
export default function RedeliveryRefundsPage() {
  return (
    <Suspense fallback={<OrderListPageSkeleton />}>
      <RedeliveryRefundPage />
    </Suspense>
  );
}
