/**
 * Shared column presets of the money screens (accounting plan K1, 05/12): installments, receipts, receivables, invoices,
 * credit reviews, bank transactions, refunds and settlements. One width rule per kind of column, so the same kind of
 * column is equally wide on every screen at 1440px:
 * - code / money / date / status never wrap, so a status or an amount is never cut ("Đã ghi nhậ…");
 * - a name is the one column that gives way: two lines at most, the full text in a tooltip when that is not enough;
 * - a note (free text) fills what is left, two lines at most;
 * - money is right-aligned with tabular numerals.
 */
export const MONEY_COLUMN_PRESETS = {
  code: { className: "min-w-28 whitespace-nowrap", align: "left" },
  name: { className: "min-w-36", align: "left" },
  /** The column that names the row on a page of one record: it may hold sub-lines, so it takes the width left over. */
  lead: { className: "w-full min-w-48", align: "left" },
  /** Free text someone wrote (a reason): takes the width left over, two lines at most, the rest on hover. */
  note: { className: "w-full min-w-48", align: "left" },
  money: { className: "min-w-28 whitespace-nowrap tabular-nums", align: "right" },
  date: { className: "min-w-24 whitespace-nowrap tabular-nums", align: undefined },
  status: { className: "min-w-28 whitespace-nowrap [&_.flex-wrap]:flex-nowrap", align: "left" },
  actions: { className: "w-px whitespace-nowrap", align: undefined },
} as const satisfies Record<
  string,
  { className: string; align: "left" | "right" | "center" | undefined }
>;

export type MoneyColumnKind = keyof typeof MONEY_COLUMN_PRESETS;

/** Widest a name cell grows before it wraps to its second line; a wide window has the room for a company name on one. */
export const MONEY_NAME_MAX_WIDTH = "max-w-40 2xl:max-w-64";
