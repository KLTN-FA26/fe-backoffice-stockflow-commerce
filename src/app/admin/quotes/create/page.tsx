import { Suspense } from "react";

import { QuoteCreateScreen } from "../_components/QuoteFormScreens";

import { GoongMapKey } from "@/components/backoffice/GoongMapKey";
import { PageSkeleton } from "@/components/shared/PageSkeleton";

/** The delivery address dialog of the quote has a Goong map (18 BR-13): its key is read on the server per request. */
export default function QuoteCreatePage() {
  return (
    <Suspense fallback={<PageSkeleton variant="form" />}>
      <GoongMapKey>
        <QuoteCreateScreen />
      </GoongMapKey>
    </Suspense>
  );
}
