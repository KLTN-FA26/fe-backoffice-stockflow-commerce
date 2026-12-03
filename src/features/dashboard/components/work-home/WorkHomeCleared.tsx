import { Check } from "lucide-react";

import { Card } from "@/components/shared/Card";

import { WorkQuickLinks } from "./WorkQuickLinks";

import type { WorkQuickLink } from "../../work-quick-links";

export interface WorkCleared {
  title: string;
  /** Nhãn mở đầu dòng "Mở nhanh". */
  description: string;
}

/** Ngày không có việc: MỘT thẻ "đã xử lý hết" (ô icon dấu tích tông positive) kèm các danh sách mở nhanh. */
export function WorkHomeCleared({
  links,
  title,
  description,
}: WorkCleared & { links: readonly WorkQuickLink[] }) {
  return (
    <Card className="flex items-start gap-3">
      <span className="border-positive/30 bg-positive/10 grid size-10 shrink-0 place-items-center rounded-[var(--r-md)] border">
        <Check className="text-positive size-5" aria-hidden />
      </span>
      <div className="min-w-0">
        <h3 className="text-ink-primary text-[0.9375rem] font-semibold">{title}</h3>
        <WorkQuickLinks links={links} lead={description} className="mt-1 text-[0.8125rem]" />
      </div>
    </Card>
  );
}
