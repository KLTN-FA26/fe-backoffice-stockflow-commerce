import { ORDER_NEXT_STEP_ACTORS, ORDER_NEXT_STEP_STRIP_LABELS } from "@/constants";

import { SectionLink } from "./SectionLink";

import type { NextStepRow } from "@/components/shared/NextStepNotice";
import type { OrderWaiting } from "../use-order-waiting";

const W = ORDER_NEXT_STEP_STRIP_LABELS.waiting;

/** A step done further down the page: its text leads there. */
export function StepLink({ href, children }: { href: `#${string}`; children: string }) {
  return (
    <SectionLink href={href}>
      {children} <span aria-hidden="true">↓</span>
    </SectionLink>
  );
}

type WaitingKind = Exclude<keyof OrderWaiting, "retry">;

/** Decisions in the tabs below, one row each. All are Sales' to make (docs 17 §4.8, §4.15, §4.16). */
export function waitingRows(waiting: OrderWaiting): Record<WaitingKind, NextStepRow | null> {
  const row = (key: WaitingKind, href: `#${string}`, text: string): NextStepRow | null =>
    waiting[key] > 0
      ? {
          key,
          actor: ORDER_NEXT_STEP_ACTORS.sales,
          text: <StepLink href={href}>{text}</StepLink>,
        }
      : null;
  return {
    cancellationRequests: row("cancellationRequests", W.cancellationAnchor, W.cancellation),
    deliveryFailures: row(
      "deliveryFailures",
      W.failuresAnchor,
      W.failures(waiting.deliveryFailures),
    ),
    shortfalls: row("shortfalls", W.shortfallsAnchor, W.shortfalls(waiting.shortfalls)),
  };
}
