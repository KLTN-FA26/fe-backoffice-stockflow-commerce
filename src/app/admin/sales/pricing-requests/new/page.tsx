import { Suspense } from "react";

import { PricingRequestCreatePage } from "@/features/pricing-request";
import { GoongMapKey } from "@/components/backoffice/GoongMapKey";
import { PageSkeleton } from "@/components/shared/PageSkeleton";

/** A new delivery address is added here on a Goong map (18 BR-13): its key is read on the server per request. */
export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton variant="detail" />}>
      <GoongMapKey>
        <PricingRequestCreatePage />
      </GoongMapKey>
    </Suspense>
  );
}
