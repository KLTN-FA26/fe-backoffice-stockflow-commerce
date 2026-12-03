import { Suspense } from "react";

import { InternalRequestsScreen } from "@/features/chat";

import { PageSkeleton } from "@/components/shared/PageSkeleton";

export default function ChatInternalRequestsPage() {
  return (
    <Suspense fallback={<PageSkeleton variant="list" />}>
      <InternalRequestsScreen />
    </Suspense>
  );
}
