import { Suspense } from "react";

import { OrderProgressPage } from "@/features/order-progress";
import { PageSkeleton } from "@/components/shared/PageSkeleton";

/** "Tiến độ đơn của khách" (HOP-DONG-API-1 §E6) — quyền trang do `OrderProgressPage` kiểm. */
export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton variant="list" />}>
      <OrderProgressPage />
    </Suspense>
  );
}
