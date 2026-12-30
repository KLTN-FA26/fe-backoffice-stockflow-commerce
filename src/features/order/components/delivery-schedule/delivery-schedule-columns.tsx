import { DELIVERY_SCHEDULE_LABELS as L } from "@/constants";
import { DELIVERY_BATCH_PAYMENT_LABELS } from "@/constants/labels-order";

import type { DocumentTableColumn } from "@/components/shared/DocumentTable";

/** The two columns that show only where they have something to say. */
export interface ScheduleColumnsShown {
  payment: boolean;
  move: boolean;
}

export const scheduleColumns = (shows: ScheduleColumnsShown): DocumentTableColumn[] => [
  { key: "batch", label: L.batchHeader, width: "w-56" },
  { key: "window", label: L.window, width: "w-48" },
  { key: "cartons", label: L.cartonsHeader },
  ...(shows.payment
    ? [{ key: "payment", label: DELIVERY_BATCH_PAYMENT_LABELS.title, width: "w-68" }]
    : []),
  ...(shows.move
    ? [
        {
          key: "move",
          label: <span className="sr-only">{L.actionsHeader}</span>,
          width: "w-38",
          align: "right" as const,
        },
      ]
    : []),
];
