import Link from "next/link";
import { History } from "lucide-react";

import { ADMIN_ROUTES, PRINT_HISTORY_LABELS as H } from "@/constants";

/** Link sang lịch sử cấu hình in đã lọc sẵn (`?method=` từ trang cách in, `?variant=` từ tra quy cách). */
export function HistoryLink({ filter }: { filter: { method: string } | { variant: string } }) {
  const search = new URLSearchParams(filter).toString();
  return (
    <Link
      href={`${ADMIN_ROUTES.printHistory}?${search}`}
      className="text-accent-text inline-flex items-center gap-1 text-[0.8125rem] hover:underline"
    >
      <History className="size-3.5" aria-hidden />
      {H.historyLink}
    </Link>
  );
}
