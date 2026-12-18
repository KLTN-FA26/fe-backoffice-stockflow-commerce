import { Suspense } from "react";

import { QuoteCreateScreen } from "../_components/QuoteFormScreens";

import { PageSkeleton } from "@/components/shared/PageSkeleton";

export default function QuoteCreatePage() {
  return (
    <Suspense fallback={<PageSkeleton variant="form" />}>
      <QuoteCreateScreen />
    </Suspense>
  );
}
