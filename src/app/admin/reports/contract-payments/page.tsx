import { Suspense } from "react";

import { ContractPaymentsView } from "@/features/reporting";
import { PageSkeleton } from "@/components/shared/PageSkeleton";

/** Thanh toán theo hợp đồng (duyệt 05/12) — quyền `reporting-finance` VIEW_PAGE + READ do `ContractPaymentsView` kiểm. */
export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton variant="list" />}>
      <ContractPaymentsView />
    </Suspense>
  );
}
