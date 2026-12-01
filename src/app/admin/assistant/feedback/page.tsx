import { Suspense } from "react";
import { notFound } from "next/navigation";

import { IS_ASSISTANT_UI } from "@/lib/config";

import { MarkedAnswerList } from "@/features/assistant/admin";
import { PageSkeleton } from "@/components/shared/PageSkeleton";

/** Câu trả lời của trợ lý bị chấm (contract §5.1). Cờ `ASSISTANT_UI` tắt → 404; quyền do `MarkedAnswerList` kiểm. */
export default function Page() {
  if (!IS_ASSISTANT_UI) notFound();
  return (
    <Suspense fallback={<PageSkeleton variant="list" />}>
      <MarkedAnswerList />
    </Suspense>
  );
}
