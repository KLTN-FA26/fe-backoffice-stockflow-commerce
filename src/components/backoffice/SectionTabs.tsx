import { cn } from "cn";
import Link from "next/link";

import { TAB, TAB_OFF, TAB_ON, TAB_STRIP } from "@/components/shared/tab-classes";

import type { SectionTabsModel } from "./nav-sections";

/**
 * Strip under the topbar with the pages of one section (`NavSection`). Links, not an ARIA tablist: each tab is a page of its
 * own with its own address, so back, "open in a new tab" and page search keep working.
 */
export function SectionTabs({ section, tabs, activeId }: SectionTabsModel) {
  return (
    <nav
      aria-label={section.label}
      className={cn(TAB_STRIP, "bg-bg-base h-11 shrink-0 px-4 print:hidden")}
    >
      {tabs.map((tab) => {
        const active = tab.id === activeId;
        return (
          <Link
            key={tab.id}
            href={tab.href}
            aria-current={active ? "page" : undefined}
            className={cn(TAB, active ? TAB_ON : TAB_OFF)}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
