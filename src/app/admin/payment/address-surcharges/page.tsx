import { Suspense } from "react";

import { AddressSurchargeList, OrderListPageSkeleton } from "@/features/order";

/** Phụ phí đổi địa chỉ chờ Kế toán nhập (HOP-DONG-API-L6 §E) — quyền `sales-address-change-fees:READ`. */
export default function AddressSurchargesPage() {
  return (
    <Suspense fallback={<OrderListPageSkeleton />}>
      <AddressSurchargeList />
    </Suspense>
  );
}
