import { cn } from "cn";

import { WORK_QUEUE_LABELS as L } from "@/constants/dashboard";

import { Card } from "@/components/shared/Card";

import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

interface WorkCardProps {
  id: string;
  title: string;
  icon: LucideIcon;
  /** Tổng việc của người xem — chỉ hiện khi đã biết và > 0. */
  total?: number | undefined;
  /** Lớp chiếm cột trên lưới 12 cột (do lưới tính). */
  className?: string;
  children: ReactNode;
}

/** Khung một thẻ phân hệ: icon + tiêu đề (h3) + tổng; thẻ kéo cao bằng thẻ cùng hàng của lưới. */
export function WorkCard({ id, title, icon: Icon, total, className, children }: WorkCardProps) {
  return (
    <section aria-labelledby={id} className={cn("flex min-w-0 flex-col", className)}>
      <Card className="flex flex-1 flex-col p-0 pb-1.5">
        <div className="flex items-center gap-2.5 border-b border-(--table-line) px-3 py-2.5">
          <Icon className="text-ink-secondary size-4 shrink-0" aria-hidden />
          <h3 id={id} className="text-ink-primary min-w-0 truncate text-sm font-semibold">
            {title}
          </h3>
          {total !== undefined && total > 0 && (
            <span className="bg-dot-info/10 text-accent-text ml-auto rounded-full px-2 py-0.5 font-mono text-xs font-semibold tabular-nums">
              <span aria-hidden>{total}</span>
              <span className="sr-only">{L.areaTotal(String(total))}</span>
            </span>
          )}
        </div>
        {children}
      </Card>
    </section>
  );
}
