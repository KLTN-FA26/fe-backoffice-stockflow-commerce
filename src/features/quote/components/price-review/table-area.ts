/**
 * A table of the price review: its panel is the frame, so the table only draws the line above itself and scrolls sideways
 * on its own. The focus ring stays inside, where the panel does not cut it off.
 */
export const REVIEW_TABLE_AREA =
  "focus-visible:ring-brand overflow-x-auto border-t border-(--table-line) focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset";
