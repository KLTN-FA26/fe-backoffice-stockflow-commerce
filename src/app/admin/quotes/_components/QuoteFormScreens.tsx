"use client";

import { QuoteCreate, QuoteEdit } from "@/features/quote";

/** Client wrappers of the quote screens (the draw screen reads its search parameters on the client). */
export function QuoteCreateScreen() {
  return <QuoteCreate />;
}

export function QuoteEditScreen({ id }: { id: string }) {
  return <QuoteEdit id={id} />;
}
