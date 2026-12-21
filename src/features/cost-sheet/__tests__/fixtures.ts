/** Shapes the BE sends (`SheetView`, `CostingFacts`, `PricingCostsResponse`), nulls left out as `non_null` does. */

import { BE_ROLE_SEED_GRANTS } from "@/lib/api/mock-role-seed-grants";
import { MOCK_USER_GRANTS } from "@/lib/api/mock-user-grants";

import type { PermissionCode } from "@/lib/auth/me-permissions";

export const SHEET_ID = "0193a000-0000-7000-8000-000000000001";
export const OLD_SHEET_ID = "0193a000-0000-7000-8000-000000000000";
export const PRICING_REQUEST_ID = "0193a000-0000-7000-8000-000000000101";
export const CUSTOMER_ID = "0193a000-0000-7000-8000-000000000301";

/** This package's codes out of a grant list (the test roles of `api-screen.tsx` do not carry them). */
const costGrants = (codes: readonly PermissionCode[]) =>
  codes.filter((code) => /^sales-(cost-sheets|margin-policies):/.test(code));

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
  pricingRequestId: PRICING_REQUEST_ID,
  pricingRequestNumber: "YCG-20261221-0001",
  breaks: [{ minCartons: 1, unitCost: 1000, band: band(1000) }],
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

/** An old per-SKU sheet ("từ N thùng"), closed: it still opens, read only. */
export const historicSheet = {
  ...sheet,
  id: "0193a000-0000-7000-8000-000000000002",
  status: "CLOSED",
  pricingRequestId: undefined,
  pricingRequestNumber: undefined,
  breaks: [
    { minCartons: 20, unitCost: 1000, band: band(1000) },
    { minCartons: 50, unitCost: 900, band: band(900) },
  ],
};

const producer = { id: "p-1", code: "IN-BN", name: "Xưởng in Bắc Ninh", address: "KCN Quế Võ" };
const producerB = { id: "p-2", code: "IN-HY", name: "Xưởng in Hưng Yên", address: "KCN Phố Nối" };

export const facts = {
  pricingRequestId: PRICING_REQUEST_ID,
  requestNumber: "YCG-20261221-0001",
  status: "AWAITING_COST",
  version: 4,
  customer: { id: CUSTOMER_ID, code: "KH-TSM", name: "Công ty CP Trà Sữa Mây" },
  deliveryAddress: {
    addressId: "a-1",
    recipientName: "Chị Mây",
    phone: "0901234567",
    line1: "12 Nguyễn Trãi",
    wardCode: "00001",
    countryCode: "VN",
    label: "12 Nguyễn Trãi, Thanh Xuân, Hà Nội",
  },
  batchCount: 2,
  deliveryDates: ["2027-01-10", "2027-02-10"],
  batches: [
    { batchNo: 1, cartons: 40, volumeM3: 5.24, weightKg: 380 },
    { batchNo: 2, cartons: 60, volumeM3: 7.86, weightKg: 570 },
  ],
  warehouses: [
    { id: "w-1", code: "KHO-HN", name: "Kho Hà Nội", address: "KCN Quang Minh" },
    { id: "w-2", code: "KHO-HCM", name: "Kho Hồ Chí Minh", address: "Thủ Đức" },
  ],
  feasibilityNote: "Kịp cả hai đợt",
  belowMoqNote: null,
  lines: [
    {
      lineId: "line-1",
      lineNo: 1,
      sku: "LY-12OZ-TSM",
      productName: "Ly giấy 12 oz",
      material: "Giấy PE",
      printMethodCode: "FLEXO",
      printMethodName: "In flexo",
      layout: "Quấn quanh",
      colourCount: 2,
      inks: [{ hex: "#1E5AA8", name: "Pantone 2945 C", white: false, spot: true, special: false }],
      plateCount: 2,
      plateSet: {
        id: "ps-1",
        status: "IN_USE",
        expired: false,
        plateReuse: "REUSABLE",
        plateCost: 1500000,
      },
      producers: [producer, producerB],
      unitsPerCarton: 1000,
      cartons: 100,
      totalUnits: 100000,
      carton: { lengthMm: 520, widthMm: 420, heightMm: 600, weightKg: 9.5, volumeM3: 0.131 },
      totalVolumeM3: 13.1,
      totalWeightKg: 950,
      batchCartons: [40, 60],
      files: { printReadyUrl: "https://files.example/print.pdf" },
    },
  ],
  totals: { cartons: 100, units: 100000, volumeM3: 13.1, weightKg: 950 },
  copyText: "YCG-20261221-0001\nLY-12OZ-TSM: 100 thùng",
};

export const costs = {
  pricingRequestId: PRICING_REQUEST_ID,
  status: "COSTED",
  version: 5,
  lines: [
    {
      lineId: "line-1",
      sku: "LY-12OZ-TSM",
      costSheetId: SHEET_ID,
      unitCost: 1000,
      validFrom: "2026-12-21",
      validUntil: "2027-01-20",
      origin: "ENTERED",
      enteredAt: "2026-12-21T02:00:00Z",
      suggestedUnitPrice: 1300,
      floorUnitPrice: 1150,
    },
  ],
};
