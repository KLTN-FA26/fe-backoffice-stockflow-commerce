"use client";

import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { ADMIN_ROUTES, PRODUCTION_LABELS } from "@/constants";

import { Notice } from "@/components/shared/Notice";
import { Button } from "@/components/ui/button";

import type { ReactNode } from "react";

const L = PRODUCTION_LABELS.drawUp;

/** Mục trong thân panel: tiêu đề + một dòng mô tả, nội dung (bảng tự có khung) ngay dưới. */
export function Section({
  id,
  title,
  hint,
  children,
}: {
  id: string;
  title: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <section className="space-y-2" aria-labelledby={id}>
      <div>
        <h3 id={id} className="text-ink-primary text-sm font-semibold">
          {title}
        </h3>
        {hint && <p className="text-ink-secondary text-xs">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

/** Vị trí trong hàng đợi đang lọc + đợt trước / sau (không có thì nút khoá). */
export interface BatchQueue {
  position: number;
  total: number;
  onPrev?: () => void;
  onNext?: () => void;
}

export function QueueNav({ queue }: { queue: BatchQueue }) {
  return (
    <span className="text-ink-secondary flex items-center gap-1 text-xs tabular-nums">
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-label={L.prevBatch}
        disabled={!queue.onPrev}
        onClick={queue.onPrev}
      >
        <ChevronLeft className="size-4" aria-hidden />
      </Button>
      {L.queuePosition(queue.position, queue.total)}
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-label={L.nextBatch}
        disabled={!queue.onNext}
        onClick={queue.onNext}
      >
        <ChevronRight className="size-4" aria-hidden />
      </Button>
    </span>
  );
}

/** Đơn nháp vừa lập (id để mở chi tiết, mã để đọc). */
export interface DrawnOrder {
  id: string;
  code: string;
  /** Đợt vẫn còn thiếu (đã giao một phần cho một xưởng): panel ở lại đợt đó. */
  stillShort: boolean;
}

/** Báo đơn nháp vừa lập — panel đã sang đợt kế tiếp, hoặc ở lại vì đợt còn thiếu; link mở đơn nháp để sửa / gửi. */
export function DrawnNotice({ drawn }: { drawn: DrawnOrder }) {
  return (
    <Notice tone="positive">
      {drawn.stillShort ? L.drawnStay(drawn.code) : L.drawnNotice(drawn.code)}{" "}
      <Link
        href={ADMIN_ROUTES.productionOrders.detail(drawn.id)}
        className="text-accent-text font-medium hover:underline"
      >
        {L.drawnOpen}
      </Link>
    </Notice>
  );
}
