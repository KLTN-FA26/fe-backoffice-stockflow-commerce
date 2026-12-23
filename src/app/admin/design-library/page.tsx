import { Suspense } from "react";

import { DesignLibraryPage } from "@/features/design-library";

import { PageSkeleton } from "@/components/shared/PageSkeleton";

export default function DesignLibraryRoute() {
  return (
    <Suspense fallback={<PageSkeleton variant="list" />}>
      <DesignLibraryPage />
    </Suspense>
  );
}
