"use client";

import { useEffect, useRef } from "react";
import { ArrowRight } from "lucide-react";
import Link from "next/link";

import { NEXT_IN_QUEUE_LABELS as L } from "@/constants/labels-next-in-queue";

import { DETAIL_ACTION_CLASS } from "@/components/shared/DetailSection";
import { Button } from "@/components/ui/button";

export interface QueueItem {
  /** The document's own number: the queue is not sorted by urgency, so the button names what it opens. */
  code: string;
  href: string;
  /** How many wait, this one included. */
  waiting: number;
}

/**
 * The way on after a decision, in the strip that tells its result (`useDecidedHere`): the next document waiting in the
 * same queue. `undefined` while the queue is read — nothing is drawn, so nothing is announced that may not hold; `null`
 * once it is empty.
 */
export function NextInQueue({
  next,
  emptyLabel,
}: {
  next: QueueItem | null | undefined;
  emptyLabel: string;
}) {
  const link = useRef<HTMLAnchorElement>(null);
  const href = next?.href;
  useEffect(() => {
    // The button that took the decision left the page with it: keyboard work would start over from the top. Focus that
    // is still somewhere on the page is never taken away.
    if (href && document.activeElement === document.body) link.current?.focus();
  }, [href]);
  if (next === undefined) return null;
  if (next === null) return <span className="text-ink-secondary shrink-0">{emptyLabel}</span>;
  return (
    <Button
      asChild
      size="sm"
      variant="outline"
      className={`${DETAIL_ACTION_CLASS.outline} w-auto shrink-0 gap-1.5`}
    >
      <Link ref={link} href={next.href}>
        {L.next(next.code)}
        <span className="text-ink-secondary font-normal tabular-nums">
          {L.waiting(next.waiting)}
        </span>
        <ArrowRight className="size-3.5" aria-hidden="true" />
      </Link>
    </Button>
  );
}
