/**
 * Sections of a work profile's menu. Pages that make up one line of work (say, the accountant's credit queues) take ONE row
 * in the sidebar and sit side by side as tabs under the topbar, instead of one menu row each.
 *
 * Presentation only: every page keeps its own route, its own permission and its own entry in the resolved menu
 * (`resolveNav`), so page search and the breadcrumb still name the page itself and nobody gains or loses a page.
 */

import type { LucideIcon } from "lucide-react";

import type { NavItem } from "./BackofficeShell";

export interface NavSection {
  /** Stable key, unique within a profile. */
  id: string;
  /** Name of the sidebar row. */
  label: string;
  icon: LucideIcon;
}

/** One row of the sidebar: a page, or a section with every page the user may open in it. */
export interface NavRow {
  key: string;
  label: string;
  icon: LucideIcon;
  /** The page the row opens: the first one of the section, in the order the profile lists them. */
  href: string;
  pages: readonly NavItem[];
}

const pageRow = (item: NavItem): NavRow => ({
  key: item.id,
  label: item.label,
  icon: item.icon,
  href: item.href,
  pages: [item],
});

/**
 * Folds the items of a group into sidebar rows; a section stands where its first page stands. A section with a single page
 * the user may open is that page under its own name: a tab strip of one says nothing.
 */
export function navRows(items: readonly NavItem[]): NavRow[] {
  const rows: NavRow[] = [];
  const done = new Set<string>();
  for (const item of items) {
    const { section } = item;
    if (!section) {
      rows.push(pageRow(item));
      continue;
    }
    if (done.has(section.id)) continue;
    done.add(section.id);
    const pages = items.filter((other) => other.section?.id === section.id);
    rows.push(
      pages.length === 1
        ? pageRow(item)
        : { key: section.id, label: section.label, icon: section.icon, href: item.href, pages },
    );
  }
  return rows;
}

export interface SectionTabsModel {
  section: NavSection;
  tabs: readonly NavItem[];
  activeId: string;
}

/**
 * Tabs of the section the open page belongs to. Only for the pages themselves: a record opened from one of them shows its own
 * header, and a strip of sibling lists above it would read as tabs of the record.
 */
export function sectionTabsFor(
  items: readonly NavItem[],
  pathname: string,
): SectionTabsModel | null {
  const active = items.find(
    (item) => item.href === pathname || item.matchPrefixes?.includes(pathname),
  );
  const section = active?.section;
  if (!active || !section) return null;
  const tabs = items.filter((item) => item.section?.id === section.id);
  return tabs.length > 1 ? { section, tabs, activeId: active.id } : null;
}
