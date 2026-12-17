"use client";

import { parseAsString, parseAsStringLiteral, useQueryState } from "nuqs";

import { MARGIN_HISTORY_FILTERS as F } from "@/constants/margin-policy";
import { MARGIN_LAYERS } from "@/constants/quote-costing";

import type { ChangeFilter } from "../types";

/** A day the URL holds, or "" when it holds none or something that is not `YYYY-MM-DD`. */
const day = (value: string) => (/^\d{4}-\d{2}-\d{2}$/.test(value) ? value : "");

/** The history's filters in the URL (nuqs); any change sends the table back to its first page. */
export function useHistoryFilter(firstPage: () => void) {
  const [layer, setLayer] = useQueryState(F.layer, parseAsStringLiteral(MARGIN_LAYERS));
  const [from, setFrom] = useQueryState(F.from, parseAsString.withDefault(""));
  const [to, setTo] = useQueryState(F.to, parseAsString.withDefault(""));
  const filter: ChangeFilter = { layer, from: day(from), to: day(to) };
  const set = (run: () => unknown) => {
    void run();
    firstPage();
  };
  return {
    filter,
    setLayer: (value: ChangeFilter["layer"]) => set(() => setLayer(value)),
    setFrom: (value: string) => set(() => setFrom(value || null)),
    setTo: (value: string) => set(() => setTo(value || null)),
    clear: () => set(() => Promise.all([setLayer(null), setFrom(null), setTo(null)])),
  };
}
