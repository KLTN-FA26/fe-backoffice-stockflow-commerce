import { Suspense } from "react";

import { DesignLibraryPage } from "@/features/design-library";

import { PageSkeleton } from "@/components/shared/PageSkeleton";

import { STUDIO_FONTS } from "./fonts";

export default function DesignLibraryRoute() {
  return (
    <Suspense fallback={<PageSkeleton variant="list" />}>
      <DesignLibraryPage fonts={STUDIO_FONTS} />
    </Suspense>
  );
}
