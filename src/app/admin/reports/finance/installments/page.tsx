import { Suspense } from "react";

import { InstallmentDrillList } from "@/features/reporting";
import { PageSkeleton } from "@/components/shared/PageSkeleton";

/** Các đợt đứng sau một con số tài chính (`?set=&customerId=&contractId=`) — quyền do `InstallmentDrillList` kiểm. */
export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton variant="list" />}>
      <InstallmentDrillList />
    </Suspense>
  );
}
