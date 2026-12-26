/**
 * The list page looked at last and how it was narrowed — global UI state (zustand, not persisted). The breadcrumb of a
 * record opened from that list leads back to the same rows, the way the browser's Back button does.
 *
 * One list only, the last one: a record reached another way has a breadcrumb to the plain list, so nobody lands on a filter
 * they set an hour ago somewhere else. A link of the menu always opens the plain list.
 */

import { create } from "zustand";

/** What opens a dialog or marks a row once: going back must not do it again. */
const ONE_OFF_PARAMS = ["create", "createFor", "highlight"] as const;

export interface LastList {
  href: string;
  /** Query string without "?", empty for the plain list. */
  query: string;
}

interface LastListState {
  last: LastList | null;
  visit: (href: string, search: string) => void;
  forget: () => void;
}

export const useLastListStore = create<LastListState>()((set) => ({
  last: null,
  visit: (href, search) => {
    const params = new URLSearchParams(search);
    for (const key of ONE_OFF_PARAMS) params.delete(key);
    set({ last: { href, query: params.toString() } });
  },
  forget: () => set({ last: null }),
}));

/** `href` with the query of the last list when it is that list, else `href` as it is. */
export function hrefOfLastList(href: string, last: LastList | null): string {
  return last && last.query && last.href === href ? `${href}?${last.query}` : href;
}
