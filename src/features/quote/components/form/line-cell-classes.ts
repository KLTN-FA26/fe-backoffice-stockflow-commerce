/**
 * Cells of the quote form's one table of goods and fees (owner 30/12/2026). Every row starts with a line as high as an
 * input (`LINE_BOX`, h-9), so words, figures and boxes stand on one line in every column; what explains a figure goes on
 * a small second line under it (`LINE_SUB`). Figures use the body font: the code font is for the SKU only.
 */
export const LINE_CELL = "px-3 py-1.5 align-top first:pl-4 last:pr-4";
export const LINE_BOX = "flex h-9 items-center";
/** The same line in a column of figures. */
export const LINE_FIGURE = "flex h-9 items-center justify-end tabular-nums whitespace-nowrap";
/** The second line of a column of figures. */
export const LINE_SUB = "text-ink-secondary text-right text-xs leading-4 tabular-nums";
/** The second line of the column of names. */
export const LINE_SUB_TEXT = "text-ink-secondary block text-xs leading-4 break-words tabular-nums";
/** A price to pick with one press, under the figures of its column. */
export const LINE_CHIP =
  "border-border-default text-ink-primary hover:bg-bg-muted h-7 rounded-(--r-sm) px-2 text-xs font-medium tabular-nums";
/** Small actions of a line, under its name: quiet until the pointer or the keyboard is on them. */
export const LINE_ACTION =
  "text-ink-secondary hover:text-ink-primary focus-visible:ring-brand/20 inline-flex items-center gap-1 rounded-(--r-sm) text-xs leading-5 underline-offset-2 outline-none hover:underline focus-visible:ring-2";
