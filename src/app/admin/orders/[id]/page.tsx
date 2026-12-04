import { Suspense } from "react";

import { GoongMapKey } from "@/components/backoffice/GoongMapKey";
import { OrderDetailWithLoadEstimate } from "@/components/backoffice/OrderDetailWithLoadEstimate";
import { RelatedConversationLink } from "@/components/backoffice/RelatedConversationLink";
import { PageSkeleton } from "@/components/shared/PageSkeleton";

interface OrderDetailPageProps {
  params: Promise<{ id: string }>;
}

/** The delivery address change of the order / contract adds or pins an address on a Goong map (18 BR-13). */
export default async function OrderDetailPage({ params }: OrderDetailPageProps) {
  const { id } = await params;
  return (
    <>
      <RelatedConversationLink target={{ kind: "ORDER", id }} />
      <Suspense fallback={<PageSkeleton variant="detail" />}>
        <GoongMapKey>
          <OrderDetailWithLoadEstimate params={params} />
        </GoongMapKey>
      </Suspense>
    </>
  );
}
