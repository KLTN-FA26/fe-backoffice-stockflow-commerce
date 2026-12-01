import { Suspense } from "react";
import { notFound } from "next/navigation";

import { IS_ASSISTANT_UI } from "@/lib/config";

import { UsageView } from "@/features/assistant/admin";
import { PageSkeleton } from "@/components/shared/PageSkeleton";

/** Thống kê sử dụng trợ lý (contract §5.2). Cờ `ASSISTANT_UI` tắt → 404; quyền do `UsageView` kiểm. */
export default function Page() {
  if (!IS_ASSISTANT_UI) notFound();
  return (
    <Suspense fallback={<PageSkeleton variant="list" />}>
      <UsageView />
    </Suspense>
  );
}
