import { Suspense } from "react";

import { PricingRequestCreatePage } from "@/features/pricing-request";
import { PageSkeleton } from "@/components/shared/PageSkeleton";

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton variant="detail" />}>
      <PricingRequestCreatePage />
    </Suspense>
  );
}
