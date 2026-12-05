import { Suspense } from "react";

import { BankLedgerView } from "@/features/bank-ledger";
import { PageSkeleton } from "@/components/shared/PageSkeleton";

/** Sổ dòng tiền (duyệt 05/12) — quyền `payment-bank-ledger` VIEW_PAGE do `BankLedgerView` kiểm. */
export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton variant="list" />}>
      <BankLedgerView />
    </Suspense>
  );
}
