import { Suspense } from "react";

import { PricingRequestRevisePage } from "@/features/pricing-request";
import { GoongMapKey } from "@/components/backoffice/GoongMapKey";
import { PageSkeleton } from "@/components/shared/PageSkeleton";

/** A new delivery address is added here on a Goong map (18 BR-13): its key is read on the server per request. */
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <Suspense fallback={<PageSkeleton variant="detail" />}>
      <GoongMapKey>
        <PricingRequestRevisePage id={id} />
      </GoongMapKey>
    </Suspense>
  );
}
