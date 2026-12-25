/** What one row of "Việc của bạn" says and opens, worked out in one place for the row itself and for "Làm ngay". */
import { WORK_QUEUE_LABELS as L } from "@/constants/dashboard";

import { lateCount, overdueNote } from "./work-home";
import { workQueueHref } from "./work-queue-row";

import type { WorkRowState } from "./work-home";
import type { WorkRowAge } from "./work-home-ages";

/** `partlyLate`: some documents of the row passed their deadline, the others still have time. */
export type WorkRowTone = "late" | "partlyLate" | "own" | "waiting" | "idle";

export interface WorkRowView {
  /** The single document when the queue holds one, the filtered list otherwise. */
  href: string;
  /** Accessible name: the visible label first (WCAG 2.5.3), then the number, the urgency in words, what the link opens. */
  name: string;
  tone: WorkRowTone;
  /** Urgency shown on the row; absent when the label already says "quá hạn". */
  tag: string | undefined;
  /** Name of the single document. */
  item: string | undefined;
  /** How long the oldest document has waited. */
  age: WorkRowAge | undefined;
}

function toneOf(state: WorkRowState): WorkRowTone {
  const { count, placement } = state;
  if (count === 0) return "idle";
  if (placement?.kind === "overdue") return "late";
  const late = lateCount(state);
  if (late > 0) return late === count ? "late" : "partlyLate";
  return placement?.kind === "waiting" ? "waiting" : "own";
}

export function workRowView(state: WorkRowState): WorkRowView {
  const { row, count, placement, item } = state;
  const loading = state.status === "loading";
  const tone = toneOf(state);
  const late = placement?.kind === "overdue" ? 0 : lateCount(state);
  const tag = late > 0 ? L.summary.overdue(String(late)) : count ? overdueNote(state) : undefined;
  // Số đếm riêng có thể đã về 0 trước khi tuổi được đọc lại
  const age = count ? state.age : undefined;
  const note = [tag, tone === "waiting" && L.waitingNote, age && L.age.note(age.text)]
    .filter(Boolean)
    .join(", ");
  return {
    href: item?.href ?? workQueueHref(row),
    name: item
      ? L.openItem(row.label, item.text, note)
      : L.openList(row.label, loading ? L.loading : String(count), note),
    tone,
    tag,
    item: item?.text,
    age,
  };
}
