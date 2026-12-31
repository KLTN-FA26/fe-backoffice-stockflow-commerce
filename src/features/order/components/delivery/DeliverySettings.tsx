import { cn } from "cn";

import { ORDER_DELIVERY_SETTINGS_LABELS } from "@/constants/labels-order";

import { DocumentSheet } from "@/components/shared/DocumentSheet";
import { FACT_LABEL_CLASS, FACT_VALUE_CLASS } from "@/components/shared/fact-classes";

import type { ReactNode } from "react";

/** The second line of a setting: what qualifies the state above it. */
export const SETTING_NOTE_CLASS = "text-ink-secondary mt-0.5 block text-[0.8125rem]";

/**
 * How the order is shipped, one line per decision: the warehouse, the trucks, delivery in parts, the hold on completion,
 * the stock lots. Every line decides by itself whether it shows, so the sheet stays away while none of them has anything
 * to say.
 */
export function DeliverySettings({ children }: { children: ReactNode }) {
  return (
    <DocumentSheet
      label={ORDER_DELIVERY_SETTINGS_LABELS.title}
      className="hidden has-[[data-setting]:not(:empty)]:block"
    >
      <h2 className="text-ink-primary px-4 py-3.5 text-sm font-semibold">
        {ORDER_DELIVERY_SETTINGS_LABELS.title}
      </h2>
      {children}
    </DocumentSheet>
  );
}

/**
 * One setting: its name, how it stands, and at the right the button that changes it. Labels, states and buttons of all
 * lines share three columns; a line whose content turns out empty (a slot without the right to see it) disappears.
 */
export function DeliverySettingRow({
  id,
  label,
  action,
  children,
}: {
  /** Anchor of the line (`#id`). */
  id?: string;
  label: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      aria-label={label}
      className={cn(
        "grid grid-cols-1 items-baseline gap-x-6 gap-y-2 px-4 py-3 has-[[data-setting]:empty]:hidden @min-[44rem]/sheet:grid-cols-[8.25rem_minmax(0,1fr)_auto]",
        id && "scroll-mt-20",
      )}
    >
      <h3 className={FACT_LABEL_CLASS}>{label}</h3>
      <div
        data-setting
        className={cn(FACT_VALUE_CLASS, "min-w-0", !action && "@min-[44rem]/sheet:col-span-2")}
      >
        {children}
      </div>
      {/* As tall as a small button, so a button and a link both sit on the middle of the first line */}
      {action && (
        <div className="-my-1 flex min-h-7 items-center self-start justify-self-start">
          {action}
        </div>
      )}
    </section>
  );
}
