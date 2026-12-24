/**
 * Bộ khuôn mẫu cho mock (hợp đồng BE `PlateSetView`, `SettingView`) — vài trạng thái để màn hình chạy đủ nhánh: đang
 * dùng, hết hạn, chưa làm, ngưng dùng vì mòn, bộ làm một phần chờ bộ gốc, làm mỗi lần in. Id cố định.
 */

import { MOCK_WORKSHOPS } from "./mock-workshop-store";

export interface MockPlateSet {
  id: string;
  skus: { customerSkuId: string; sku: string }[];
  methodCode: string;
  plateReuse: "PER_RUN" | "REUSABLE";
  plateCount: number;
  /** null = the price list has none for the method yet, or entered later without a cost. */
  cost: number | null;
  /** The price list's; null once the cost was corrected by hand, or without a price. */
  unitPrice: number | null;
  cause: string;
  companyBorne: boolean;
  status: "NOT_MADE" | "IN_USE" | "RETIRED";
  expired: boolean;
  holderWorkshopId: string | null;
  holderWorkshopName: string | null;
  madeOn: string | null;
  lastUsedOn: string | null;
  unitsPrinted: number;
  keepUntil: string | null;
  extendedUntil: string | null;
  extendedUnits: number | null;
  retired: {
    kind: string;
    reason: string | null;
    by: string | null;
    byName: string | null;
    at: string;
  } | null;
  feeState: "NONE" | "OWED" | "CARRIED" | "BORNE";
  basedOnSetId: string | null;
  baseSetId: string | null;
  note: string | null;
  version: number;
  history: Record<string, unknown>[];
  productionOrders: Record<string, unknown>[];
  base: Record<string, unknown> | null;
  partialSetIds: string[];
}

const [X1, X2] = MOCK_WORKSHOPS;
const ID = (n: number) => `77777777-7777-4777-8777-${String(n).padStart(12, "0")}`;

const set = (n: number, sku: string, over: Partial<MockPlateSet>): MockPlateSet => ({
  id: ID(n),
  skus: [{ customerSkuId: `88888888-8888-4888-8888-${String(n).padStart(12, "0")}`, sku }],
  methodCode: "FLEXO",
  plateReuse: "REUSABLE",
  plateCount: 4,
  cost: 2_000_000,
  unitPrice: 500_000,
  cause: "NEW_DESIGN",
  companyBorne: false,
  status: "IN_USE",
  expired: false,
  holderWorkshopId: X1.id,
  holderWorkshopName: X1.name,
  madeOn: "2026-09-02",
  lastUsedOn: "2026-11-20",
  unitsPrinted: 48_000,
  keepUntil: "2027-09-02",
  extendedUntil: null,
  extendedUnits: null,
  retired: null,
  feeState: "CARRIED",
  basedOnSetId: null,
  baseSetId: null,
  note: null,
  version: 0,
  history: [
    { action: "CREATED", costAfter: 2_000_000, byName: "Điều phối", at: "2026-09-01T03:00:00Z" },
  ],
  productionOrders: [],
  base: null,
  partialSetIds: [],
  ...over,
});

function seed(): MockPlateSet[] {
  return [
    set(1, "LY-GIAY-12OZ-NEX", {
      productionOrders: [
        {
          productionOrderId: "44444444-4444-4444-8444-444444444444",
          code: "PRD-20261120-0001",
          status: "IN_PRODUCTION",
          productionStartedAt: "2026-11-22T02:00:00Z",
          sku: "LY-GIAY-12OZ-NEX",
          unitsPrinted: 24_000,
        },
      ],
    }),
    set(2, "LY-GIAY-16OZ-NEX", {
      expired: true,
      keepUntil: "2026-11-30",
      holderWorkshopId: X2.id,
      holderWorkshopName: X2.name,
    }),
    set(3, "HOP-GIAY-NEX", {
      status: "NOT_MADE",
      madeOn: null,
      lastUsedOn: null,
      unitsPrinted: 0,
      keepUntil: null,
      feeState: "OWED",
    }),
    set(4, "LY-NHUA-NEX", {
      status: "RETIRED",
      retired: {
        kind: "WORN",
        reason: "Khuôn mòn sau 3 lần in",
        by: null,
        byName: "Điều phối",
        at: "2026-12-01T02:00:00Z",
      },
      cost: 2_800_000,
      unitPrice: null,
    }),
    set(5, "LY-GIAY-12OZ-NEX-V2", {
      cause: "PARTIAL",
      plateCount: 1,
      baseSetId: ID(4),
      cost: 500_000,
      base: {
        setId: ID(4),
        cause: "NEW_DESIGN",
        status: "RETIRED",
        expired: false,
        retiredKind: "WORN",
        missing: true,
        fullSetCauses: ["REMAKE_WORN"],
      },
    }),
    set(6, "LY-GIAY-DEMO-12OZ-DO", {
      methodCode: "DRY_OFFSET",
      plateReuse: "PER_RUN",
      cause: "BACKFILL",
      cost: null,
      unitPrice: null,
      feeState: "NONE",
      keepUntil: null,
    }),
    // The two SKUs the demo quotes and pricing requests sell: one never made (its fee is owed), one kept from the last order.
    set(7, "LY-GIAY-DEMO-12OZ-XANH", {
      plateCount: 3,
      cost: 1_500_000,
      status: "NOT_MADE",
      holderWorkshopId: null,
      holderWorkshopName: null,
      madeOn: null,
      lastUsedOn: null,
      unitsPrinted: 0,
      keepUntil: null,
      feeState: "OWED",
    }),
    set(8, "LY-GIAY-DEMO-12OZ-TSM", {
      plateCount: 3,
      cost: 1_500_000,
      keepUntil: "2027-12-02",
    }),
  ];
}

const state: { sets: MockPlateSet[]; setting: { expiryNoticeDays: number; version: number } } = {
  sets: seed(),
  setting: { expiryNoticeDays: 30, version: 0 },
};

export const mockPlateSets = (): MockPlateSet[] => state.sets;
export const mockPlateSetting = () => state.setting;
export const nextMockPlateSetId = (): string => ID(100 + state.sets.length);

export function resetMockPlateSets(): void {
  state.sets = seed();
  state.setting = { expiryNoticeDays: 30, version: 0 };
}
