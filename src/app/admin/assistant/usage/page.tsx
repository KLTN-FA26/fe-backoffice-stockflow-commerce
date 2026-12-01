import { Suspense } from "react";
import { notFound } from "next/navigation";

import { IS_ASSISTANT_UI } from "@/lib/config";

import { UsageSkeleton, UsageView } from "@/features/assistant/admin";

/** Thống kê sử dụng trợ lý (contract §5.2). Cờ `ASSISTANT_UI` tắt → 404; quyền do `UsageView` kiểm. */
export default function Page() {
  if (!IS_ASSISTANT_UI) notFound();
  return (
    <Suspense fallback={<UsageSkeleton />}>
      <UsageView />
    </Suspense>
  );
}
