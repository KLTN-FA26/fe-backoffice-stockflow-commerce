import { Suspense } from "react";

import { QuoteEditScreen } from "../../_components/QuoteFormScreens";

import { PageSkeleton } from "@/components/shared/PageSkeleton";

export default async function QuoteEditPage({ params }: PageProps<"/admin/quotes/[id]/edit">) {
  const { id } = await params;
  return (
    <Suspense fallback={<PageSkeleton variant="form" />}>
      <QuoteEditScreen id={id} />
    </Suspense>
  );
}
