import { describe, expect, it } from "vitest";

import { CUSTOMER_HISTORY_PERMISSIONS } from "@/constants";
import { ROLE_PERMISSIONS } from "@/test/api-screen";

import { customerParts, customerTabOf, customerTabs, historyNamedBy } from "../detail-tabs";

import type { CustomerSlots } from "../detail-tabs";
import type { PermissionCode } from "@/lib/auth";

const slot = () => null;
const SLOTS: CustomerSlots = {
  orders: slot,
  contracts: slot,
  quoteRequests: slot,
  pricingRequests: slot,
  credits: slot,
  installments: slot,
  salesHistory: slot,
};

const tabsFor = (granted: readonly string[], { mayAct = true, slots = SLOTS } = {}) =>
  customerTabs(
    customerParts({ can: (code: PermissionCode) => granted.includes(code), mayAct, slots }),
  );

describe("Trang khách: thẻ nào cho ai (backoffice-erp-ui B12)", () => {
  it("không có quyền nào ngoài mở trang: chỉ còn Hồ sơ", () => {
    expect(tabsFor([])).toEqual(["profile"]);
  });

  it("Sale: việc đang chạy trước, hồ sơ sau cùng", () => {
    const tabs = tabsFor([
      ...ROLE_PERMISSIONS.SALES_STAFF,
      "sales-contracts:READ",
      CUSTOMER_HISTORY_PERMISSIONS.read,
    ]);
    expect(tabs).toEqual([
      "orders",
      "contracts",
      "quotes",
      "requests",
      "money",
      "sales-history",
      "profile",
    ]);
  });

  it("một phần đọc được là đủ để có thẻ: Kế toán có Xin giá nhờ yêu cầu xin giá, không nhờ yêu cầu của khách", () => {
    expect(tabsFor(["sales-pricing-requests:READ"])).toEqual(["requests", "profile"]);
    expect(tabsFor(["payment-installments:READ"])).toEqual(["money", "profile"]);
  });

  it("BR-S12: khách của Sale khác → không có thẻ Xin giá (BE không trả yêu cầu và dự án cho người này)", () => {
    expect(tabsFor(ROLE_PERMISSIONS.SALES_STAFF, { mayAct: false })).not.toContain("requests");
  });

  it("trang không truyền danh sách nào thì không có thẻ của danh sách đó, dù có quyền", () => {
    const tabs = tabsFor(ROLE_PERMISSIONS.SALES_STAFF, { slots: {} });
    expect(tabs).not.toContain("orders");
    expect(tabs).not.toContain("sales-history");
    expect(tabs).toContain("quotes");
  });
});

describe("Địa chỉ cũ của trang khách vẫn mở đúng chỗ", () => {
  it.each([
    ["projects", "requests"],
    ["quote-requests", "requests"],
    ["pricing-requests", "requests"],
    ["payment-schedule", "money"],
    ["credits", "money"],
    ["portal", "profile"],
    ["history", "profile"],
    ["owners", "profile"],
    ["quotes", "quotes"],
    ["orders", "orders"],
  ])("?tab=%s → %s", (param, tab) => {
    expect(customerTabOf(param)).toBe(tab);
  });

  it("giá trị lạ hoặc không có → không chỉ định thẻ nào", () => {
    expect(customerTabOf("khong-co")).toBeNull();
    expect(customerTabOf(null)).toBeNull();
  });

  it("hai thẻ lịch sử nay là dòng thu gọn: địa chỉ mở đúng dòng", () => {
    expect(historyNamedBy("history")).toBe("status");
    expect(historyNamedBy("owners")).toBe("owner");
    expect(historyNamedBy("profile")).toBeNull();
  });
});
