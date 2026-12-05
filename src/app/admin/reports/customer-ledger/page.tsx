import { Suspense } from "react";

import { CustomerLedgerReport } from "@/features/accounting-report";
import { PageSkeleton } from "@/components/shared/PageSkeleton";

/** Sổ công nợ theo khách (K7, BE `GET /reports/accounting/customer-ledger`) — quyền `reporting-accounting` VIEW_PAGE + READ do `CustomerLedgerReport` kiểm. */
export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton variant="list" />}>
      <CustomerLedgerReport />
    </Suspense>
  );
}
