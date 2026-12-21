import Link from "next/link";
import { History } from "lucide-react";

import { ADMIN_ROUTES, PRINT_HISTORY_LABELS as H } from "@/constants";

import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

/**
 * Link sang lịch sử quy tắc in đã lọc sẵn (`?method=` từ trang cách in, `?variant=` từ tra quy cách). Lọc quy cách ở BE
 * khớp đúng id → chỉ ngoại lệ + gán loại của quy cách; nhãn và tooltip nói rõ phạm vi đó.
 */
export function HistoryLink({ filter }: { filter: { method: string } | { variant: string } }) {
  const search = new URLSearchParams(filter).toString();
  const byVariant = "variant" in filter;
  const link = (
    <Link
      href={`${ADMIN_ROUTES.printHistory}?${search}`}
      className="text-accent-text inline-flex items-center gap-1 text-[0.8125rem] hover:underline"
    >
      <History className="size-3.5" aria-hidden />
      {byVariant ? H.variantHistoryLink : H.historyLink}
    </Link>
  );
  if (!byVariant) return link;
  return (
    <Tooltip>
      <TooltipTrigger asChild>{link}</TooltipTrigger>
      <TooltipContent className="max-w-xs">{H.variantHistoryHint}</TooltipContent>
    </Tooltip>
  );
}
