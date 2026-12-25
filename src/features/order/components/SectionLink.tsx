"use client";

import { openSection } from "@/hooks/use-section-link";

import type { ReactNode } from "react";

/** A link to a section further down the order page: opens the tab the section is in (`useSectionLink`) and goes there. */
export function SectionLink({ href, children }: { href: `#${string}`; children: ReactNode }) {
  return (
    <a
      href={href}
      className="text-accent-text font-medium hover:underline"
      onClick={(event) => {
        // A click that opens a new tab or window stays the browser's.
        if (event.metaKey || event.ctrlKey || event.shiftKey) return;
        event.preventDefault();
        openSection(href.slice(1));
      }}
    >
      {children}
    </a>
  );
}
