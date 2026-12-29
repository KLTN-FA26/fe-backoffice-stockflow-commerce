/** What the accountant has to go after now, gathered by customer (tab "Cần thu" of the installments page). */

import type { Installment } from "./types";

/** Late; due within the week; or due before the goods leave, which has no day of its own (docs 15 BR-08). */
export const COLLECT_KINDS = ["overdue", "soon", "handover"] as const;
export type CollectKind = (typeof COLLECT_KINDS)[number];

/** Days ahead the page looks, today included. */
export const COLLECT_DAYS = 7;

export function collectKind(row: Pick<Installment, "overdue" | "dueDate">): CollectKind {
  if (row.overdue) return "overdue";
  return row.dueDate ? "soon" : "handover";
}

export interface CollectSum {
  count: number;
  outstanding: number;
}

export function collectSums(rows: readonly Installment[]): Record<CollectKind, CollectSum> {
  const sums = {
    overdue: { count: 0, outstanding: 0 },
    soon: { count: 0, outstanding: 0 },
    handover: { count: 0, outstanding: 0 },
  };
  for (const row of rows) {
    const sum = sums[collectKind(row)];
    sum.count += 1;
    sum.outstanding += row.outstanding;
  }
  return sums;
}

/** One line of the table. The customer's cell stands once, beside all of the customer's lines. */
export interface CollectRow {
  installment: Installment;
  /** How many lines the customer's cell covers; 0 on every line but the customer's first. */
  span: number;
  /** What the customer owes over those lines. */
  total: number;
}

/**
 * The customer who is late longest first, each customer's installments together, the earliest due first; an installment
 * without a day comes after those with one. The two lists the page reads may both hold an installment: it is kept once.
 */
export function groupByCustomer(rows: readonly Installment[]): CollectRow[] {
  const unique = [...new Map(rows.map((row) => [row.installmentId, row])).values()];
  const day = (row: Installment) => row.dueDate?.slice(0, 10) ?? "9999-12-31";
  unique.sort((a, b) => day(a).localeCompare(day(b)));
  const groups = new Map<string, Installment[]>();
  for (const row of unique) {
    // Amounts in two currencies never add up
    const key = `${row.customerId} ${row.currency}`;
    const group = groups.get(key);
    if (group) group.push(row);
    else groups.set(key, [row]);
  }
  return [...groups.values()].flatMap((group) => {
    const total = group.reduce((sum, row) => sum + row.outstanding, 0);
    return group.map((installment, index) => ({
      installment,
      span: index === 0 ? group.length : 0,
      total,
    }));
  });
}
