import { Suspense } from "react";

import { PaymentScheduleQueue } from "@/features/payment-schedule";
import { PageSkeleton } from "@/components/shared/PageSkeleton";

/** Lịch thanh toán chờ duyệt (HOP-DONG-API-1 §E4, S-3) — quyền APPROVE + READ do `PaymentScheduleQueue` kiểm. */
export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton variant="list" />}>
      <PaymentScheduleQueue />
    </Suspense>
  );
}
