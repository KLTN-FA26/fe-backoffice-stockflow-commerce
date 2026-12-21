"use client";

import { AskCostButton } from "@/features/cost-sheet";
import { QuoteCreate, QuoteEdit } from "@/features/quote";

import type { RenderAskCost } from "@/features/quote";

/*
 * "Xin giá vốn" on the quote form: the form offers it beside a line whose price breaks have no cost (NO_COST /
 * COST_EXPIRED / BELOW_LOWEST_BREAK). `features/quote` does not import `features/cost-sheet`, so the button is passed
 * in here, at the app layer. `args` = { sku, cartons, quoteId?, disabled? }; `cartons` are the breaks with no cost.
 * A render prop cannot cross from a server page to a client component, hence this client file.
 */
const renderAskCost: RenderAskCost = (args) => <AskCostButton {...args} />;

export function QuoteCreateScreen() {
  return <QuoteCreate renderAskCost={renderAskCost} />;
}

export function QuoteEditScreen({ id }: { id: string }) {
  return <QuoteEdit id={id} renderAskCost={renderAskCost} />;
}
