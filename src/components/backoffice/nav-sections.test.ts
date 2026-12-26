import { Banknote, Building2, ReceiptText } from "lucide-react";
import { describe, expect, it } from "vitest";

import { navRows, sectionTabsFor } from "./nav-sections";

import type { NavItem } from "./BackofficeShell";
import type { NavSection } from "./nav-sections";

const MONEY: NavSection = { id: "money", label: "Thu tiền", icon: Banknote };

const page = (id: string, over: Partial<NavItem> = {}): NavItem => ({
  id,
  label: `Trang ${id}`,
  href: `/admin/${id}`,
  icon: Building2,
  ...over,
});

describe("navRows — pages of one section take one sidebar row", () => {
  it("folds a section into one row where its first page stands and opens that page", () => {
    const rows = navRows([
      page("customers"),
      page("installments", { section: MONEY }),
      page("receivables", { section: MONEY }),
      page("refunds"),
    ]);
    expect(rows.map((row) => [row.label, row.href, row.pages.map((p) => p.id)])).toEqual([
      ["Trang customers", "/admin/customers", ["customers"]],
      ["Thu tiền", "/admin/installments", ["installments", "receivables"]],
      ["Trang refunds", "/admin/refunds", ["refunds"]],
    ]);
    expect(rows[1]?.icon).toBe(Banknote);
  });

  it("shows a section with one page left under the page's own name and picture", () => {
    const rows = navRows([page("receivables", { section: MONEY, icon: ReceiptText })]);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ label: "Trang receivables", icon: ReceiptText });
  });

  it("keeps every page in exactly one row", () => {
    const items = [
      page("a", { section: MONEY }),
      page("b"),
      page("c", { section: MONEY }),
      page("d"),
    ];
    const ids = navRows(items).flatMap((row) => row.pages.map((p) => p.id));
    expect([...ids].sort()).toEqual(["a", "b", "c", "d"]);
  });
});

describe("sectionTabsFor — sibling pages at the top of the open one", () => {
  const items = [
    page("installments", { section: MONEY }),
    page("receivables", { section: MONEY, matchPrefixes: ["/admin/money/overdue"] }),
    page("refunds"),
  ];

  it("lists the pages of the section on each of them", () => {
    const model = sectionTabsFor(items, "/admin/receivables");
    expect(model?.section.label).toBe("Thu tiền");
    expect(model?.tabs.map((tab) => tab.id)).toEqual(["installments", "receivables"]);
    expect(model?.activeId).toBe("receivables");
  });

  it("counts a sibling route of a page as that page", () => {
    expect(sectionTabsFor(items, "/admin/money/overdue")?.activeId).toBe("receivables");
  });

  it("is absent on a record, on a page of no section and when only one page is left", () => {
    expect(sectionTabsFor(items, "/admin/installments/0f8c")).toBeNull();
    expect(sectionTabsFor(items, "/admin/refunds")).toBeNull();
    expect(sectionTabsFor(items.slice(0, 1), "/admin/installments")).toBeNull();
  });
});
