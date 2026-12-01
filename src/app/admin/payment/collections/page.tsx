import { Suspense } from "react";
import { notFound } from "next/navigation";

import { IS_ASSISTANT_UI } from "@/lib/config";

import { CollectionsList } from "@/features/assistant/components/collections/CollectionsList";
import { PageSkeleton } from "@/components/shared/PageSkeleton";

/** Trang trợ lý AI (kế hoạch v2 §3 "Cờ tính năng"): cờ `ASSISTANT_UI` tắt → 404. Quyền do `CollectionsList` kiểm. */
export default function Page() {
  if (!IS_ASSISTANT_UI) notFound();
  return (
    <Suspense fallback={<PageSkeleton variant="list" />}>
      <CollectionsList />
    </Suspense>
  );
}
