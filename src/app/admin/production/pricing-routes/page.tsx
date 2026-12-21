import { Suspense } from "react";

import { PricingRequestList } from "@/features/pricing-request";
import { PageSkeleton } from "@/components/shared/PageSkeleton";

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton variant="list" />}>
      <PricingRequestList mode="routing" />
    </Suspense>
  );
}
