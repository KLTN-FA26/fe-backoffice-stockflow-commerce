/** Shapes the BE sends (`SheetView`, `RequestView`, `QuoteRequestEntry`), nulls left out as `non_null` does. */

import { BE_ROLE_SEED_GRANTS } from "@/lib/api/mock-role-seed-grants";
import { MOCK_USER_GRANTS } from "@/lib/api/mock-user-grants";

import type { PermissionCode } from "@/lib/auth/me-permissions";

export const SHEET_ID = "0193a000-0000-7000-8000-000000000001";
export const OLD_SHEET_ID = "0193a000-0000-7000-8000-000000000000";
export const REQUEST_ID = "0193a000-0000-7000-8000-000000000101";
export const QUOTE_REQUEST_ID = "0193a000-0000-7000-8000-000000000201";
export const CUSTOMER_ID = "0193a000-0000-7000-8000-000000000301";

/** This package's codes out of a grant list (the test roles of `api-screen.tsx` do not carry them). */
const costGrants = (codes: readonly PermissionCode[]) =>
  codes.filter((code) => /^sales-(cost-sheets|cost-requests|margin-policies):/.test(code));

/** The grants P0 copied from seed V20270420000400 / V20270420002410, per role. */
export const GRANTS = {
  ACCOUNTANT: costGrants(MOCK_USER_GRANTS["USER-ACC-01"] ?? []),
  SALES_MANAGER: costGrants(BE_ROLE_SEED_GRANTS.SALES_MANAGER),
  SALES_STAFF: costGrants(BE_ROLE_SEED_GRANTS.SALES_STAFF),
  PRODUCTION_COORDINATOR: costGrants(BE_ROLE_SEED_GRANTS.PRODUCTION_COORDINATOR),
} satisfies Record<string, readonly PermissionCode[]>;

const band = (cost: number, layer = "DEFAULT", min = 15, target = 30) => ({
  minMarkupPercent: min,
  targetMarkupPercent: target,
  floorUnitPrice: Math.ceil((cost * (100 + min)) / 100),
  suggestedUnitPrice: Math.ceil((cost * (100 + target)) / 1000) * 10,
  floorMarginOnPrice: 13.04,
  suggestedMarginOnPrice: 23.08,
  layer,
});

export const sheet = {
  id: SHEET_ID,
  sku: "LY-12OZ-TSM",
  customerSkuId: "0193a000-0000-7000-8000-000000000401",
  customerId: CUSTOMER_ID,
  customerName: "Công ty CP Trà Sữa Mây",
  productType: {
    id: "pt-1",
    code: "LY_GIAY",
    name: "Ly giấy",
    shape: "CUP",
    sortOrder: 1,
    status: "ACTIVE",
  },
  status: "ACTIVE",
  state: "VALID",
  origin: "ENTERED",
  validFrom: "2026-12-01",
  validUntil: "2027-03-01",
  breaks: [
    { minCartons: 20, unitCost: 1000, band: band(1000) },
    { minCartons: 50, unitCost: 900, band: band(900) },
  ],
  enteredByName: "Kế toán A",
  enteredAt: "2026-12-01T02:00:00Z",
  version: 3,
  history: [{ kind: "COST", action: "ENTERED", byName: "Kế toán A", at: "2026-12-01T02:00:00Z" }],
};

export const oldBand = {
  id: "band-old",
  minMarkupPercent: 20,
  targetMarkupPercent: 35,
  breaks: [],
  reason: "Khách lâu năm",
  setByName: "QLBH",
  setAt: "2026-10-01T02:00:00Z",
  version: 0,
};

export const oldSheet = {
  ...sheet,
  id: OLD_SHEET_ID,
  status: "SUPERSEDED",
  state: "SUPERSEDED",
  enteredAt: "2026-09-01T02:00:00Z",
  override: oldBand,
  version: 1,
};

export const request = {
  id: REQUEST_ID,
  sku: "LY-12OZ-XANH",
  customerSkuId: "0193a000-0000-7000-8000-000000000402",
  customerId: CUSTOMER_ID,
  customerName: "Khách hàng demo",
  cartons: [40, 100],
  missingCartons: [40, 100],
  revisionOf: { customerSkuId: "0193a000-0000-7000-8000-000000000401", sku: "LY-12OZ-TSM" },
  sources: [
    {
      id: "src-1",
      kind: "QUOTE_REQUEST",
      quoteRequestId: QUOTE_REQUEST_ID,
      cartons: [40, 100],
      requestedAt: "2026-12-17T02:00:00Z",
    },
  ],
  openedAt: "2026-12-17T02:00:00Z",
  dueAt: "2026-12-17T10:00:00Z",
  overdue: true,
  status: "OPEN",
  version: 2,
};
