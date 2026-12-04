import { describe, expect, it } from "vitest";

import { ADMIN_ROUTES } from "@/constants";
import { PRICING_SETTINGS_PERMISSIONS as P } from "@/constants/pricing-settings";

import { NAV_GROUPS, navItemVisibility, resolveNav } from "./BackofficeShell";

describe("pricing settings navigation", () => {
  it("READ gate matches the route; UPDATE alone grants no access", () => {
    const item = NAV_GROUPS.flatMap((g) => g.items).find(
      (i) => i.href === ADMIN_ROUTES.pricingSettings,
    );
    if (!item) throw new Error("pricing menu entry missing");
    expect(navItemVisibility((p) => p === P.read)(item)).toBe(true);
    expect(navItemVisibility((p) => p === P.update)(item)).toBe(false);
  });
  it.each(["sales", "sales-lead"] as const)(
    "%s role menu includes settings for a reader",
    (profile) => {
      const groups = resolveNav(
        profile,
        navItemVisibility((p) => p === P.read),
      );
      expect(
        groups.flatMap((g) => g.items).some((i) => i.href === ADMIN_ROUTES.pricingSettings),
      ).toBe(true);
    },
  );
});
