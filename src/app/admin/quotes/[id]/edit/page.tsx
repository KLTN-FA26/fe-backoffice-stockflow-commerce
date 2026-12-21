import { Suspense } from "react";

import { QuoteEditScreen } from "../../_components/QuoteFormScreens";

import { GoongMapKey } from "@/components/backoffice/GoongMapKey";
import { PageSkeleton } from "@/components/shared/PageSkeleton";

/** The delivery address dialog of the quote has a Goong map (18 BR-13): its key is read on the server per request. */
export default async function QuoteEditPage({ params }: PageProps<"/admin/quotes/[id]/edit">) {
  const { id } = await params;
  return (
    <Suspense fallback={<PageSkeleton variant="form" />}>
      <GoongMapKey>
        <QuoteEditScreen id={id} />
      </GoongMapKey>
    </Suspense>
  );
}
