import { beforeEach, describe, expect, it } from "vitest";

import { hrefOfLastList, useLastListStore } from "./use-last-list";

const last = () => useLastListStore.getState().last;
const visit = (href: string, search: string) => useLastListStore.getState().visit(href, search);

describe("useLastListStore", () => {
  beforeEach(() => useLastListStore.getState().forget());

  it("leads back to the list as it was narrowed, and to no other list", () => {
    visit("/admin/orders", "status=Draft&page=3");
    expect(hrefOfLastList("/admin/orders", last())).toBe("/admin/orders?status=Draft&page=3");
    expect(hrefOfLastList("/admin/quotes", last())).toBe("/admin/quotes");
  });

  it("another list in between: the first one is forgotten", () => {
    visit("/admin/orders", "status=Draft");
    visit("/admin/customers", "");
    expect(hrefOfLastList("/admin/orders", last())).toBe("/admin/orders");
    expect(hrefOfLastList("/admin/customers", last())).toBe("/admin/customers");
  });

  it("does not bring back a dialog or a marked row", () => {
    visit("/admin/returns/receipts", "create=true&highlight=r-1&tab=open");
    expect(hrefOfLastList("/admin/returns/receipts", last())).toBe(
      "/admin/returns/receipts?tab=open",
    );
  });
});
