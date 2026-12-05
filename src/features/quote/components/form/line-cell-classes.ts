/**
 * Classes shared by the cells of the quote form's lines table (owner 06/12/2026: one row height, aligned numbers). Every
 * cell starts with a box the height of an input (`LINE_BOX`, h-9) so text and inputs sit on one line; a second line, when
 * there is one, is `LINE_SUB` in every column.
 */
export const LINE_NUM = "tabular-nums font-[family-name:var(--font-mono)]";
export const LINE_CELL = "px-3 py-2 align-top";
export const LINE_BOX = "flex h-9 items-center";
export const LINE_SUB = "text-ink-secondary mt-1 text-right text-xs leading-4 tabular-nums";
