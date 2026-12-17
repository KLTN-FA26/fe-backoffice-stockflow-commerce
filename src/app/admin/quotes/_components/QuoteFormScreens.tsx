"use client";

import { QuoteCreate, QuoteEdit } from "@/features/quote";

import type { RenderAskCost } from "@/features/quote";

/*
 * ── SLOT: "Xin giá vốn" on the quote form (package P3) ──────────────────────────────────────────────────────────────
 * The quote form offers "Xin giá vốn" beside a line whose price breaks have no cost (NO_COST / COST_EXPIRED /
 * BELOW_LOWEST_BREAK). `features/quote` does not import `features/cost-sheet`, so the button is passed in here, at the
 * app layer. Until it is, nothing renders. After P3 merges, replace the line below with, e.g.:
 *
 *   import { AskCostButton } from "@/features/cost-sheet";
 *   const renderAskCost: RenderAskCost = (args) => <AskCostButton {...args} />;
 *
 * `args` = { sku, cartons, quoteId?, disabled? } (P3's `AskCostButton` props; `cartons` are the breaks with no cost).
 * A render prop cannot cross from a server page to a client component, hence this client file.
 */
const renderAskCost: RenderAskCost | undefined = undefined;

export function QuoteCreateScreen() {
  return <QuoteCreate renderAskCost={renderAskCost} />;
}

export function QuoteEditScreen({ id }: { id: string }) {
  return <QuoteEdit id={id} renderAskCost={renderAskCost} />;
}
