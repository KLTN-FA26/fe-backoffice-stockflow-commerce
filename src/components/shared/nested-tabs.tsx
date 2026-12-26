"use client";

import { createContext, useContext } from "react";

import type { ReactNode } from "react";

const NestedTabsContext = createContext(false);

/**
 * True for the pages under a strip of sibling pages (the shell sets it): their own `PageTabs` then take the second-level look.
 */
export function NestedTabsProvider({ value, children }: { value: boolean; children: ReactNode }) {
  return <NestedTabsContext.Provider value={value}>{children}</NestedTabsContext.Provider>;
}

export function useNestedTabs(): boolean {
  return useContext(NestedTabsContext);
}
