"use client";

import { QuoteEdit } from "@/features/quote";

/** Client wrapper of the quote edit screen. */
export function QuoteEditScreen({ id }: { id: string }) {
  return <QuoteEdit id={id} />;
}
