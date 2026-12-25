/**
 * Looks of a tab strip, in one place: `PageTabs` (tabs that switch the content of a page) and the shell's section strip (links
 * to sibling pages) must read as the same control.
 */

/** The line the tabs sit on. */
export const TAB_STRIP =
  "border-border-default text-ink-secondary flex w-full items-end gap-1 border-b";

/** One tab: text on the line, the open one underlined over it. */
export const TAB =
  "focus-visible:ring-border-strong relative -mb-px inline-flex h-10 items-center justify-center gap-1.5 rounded-t-md px-3 text-sm whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:outline-none after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:rounded-full";
export const TAB_ON = "text-ink-primary after:bg-ink-primary font-medium";
export const TAB_OFF = "hover:text-ink-primary after:bg-transparent";

/**
 * Second level: when the shell already shows a strip of sibling pages, or the tabs only narrow the table of a list, they are
 * pills, so two identical underlined rows never stand on top of each other. Ink, not blue: a view is not a filter chip.
 */
export const PILL_STRIP =
  "border-border-default bg-bg-surface text-ink-secondary flex h-8 w-fit max-w-full items-center gap-0.5 rounded-full border p-0.5 shadow-(--control-shadow)";
export const PILL =
  "focus-visible:ring-border-strong inline-flex h-full items-center justify-center gap-1.5 rounded-full px-3 text-[0.8125rem] font-medium whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:outline-none";
export const PILL_ON = "bg-bg-muted text-ink-primary";
export const PILL_OFF = "hover:text-ink-primary";
