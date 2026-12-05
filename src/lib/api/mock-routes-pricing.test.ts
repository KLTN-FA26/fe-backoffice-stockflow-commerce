import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { PRICING_API as A } from "@/constants/pricing-settings";

import { useAuthStore } from "@/lib/auth/auth-store";

import {
  estimateDistance,
  getDistancePolicy,
  getDistanceVersions,
  getOriginChanges,
  getOrigins,
  saveDistancePolicy,
  saveOrigin,
} from "@/features/freight-settings/distance-api";
import {
  createPlateFee,
  deletePlateFee,
  getPlateChanges,
  getPlateFees,
  getThreshold,
  getThresholdChanges,
  lookupPlateFee,
  saveThreshold,
  updatePlateFee,
} from "@/features/pricing-settings/api";
import { checkLinePrices } from "@/features/quote/line-price-check-api";
import { createWarehouse } from "@/features/warehouse-map/api";
import { setWarehouseOrigin } from "@/features/warehouse-map/warehouse-origin";

import { api } from "./client";
import { ApiError } from "./error";
import { activateMockAdapter } from "./mock-adapter";
import { deleteCustomerPrice, resetCustomerPriceMockStore } from "./mock-customer-price-store";
import { pricingMock, resetPricingMock } from "./mock-pricing-store";
import { WF02_DEMO_CUSTOMER_ID, XANH_SKU } from "./mock-quote-seed";
import { resetWarehouseMockStore } from "./mock-warehouse-store";
import {
  deleteStandardPrice,
  DEMO_CUP_VARIANT,
  resetStandardPriceMockStore,
} from "./mock-standard-price-store";

vi.setConfig({ testTimeout: 30000 });
const original = api.defaults.adapter;
const login = (userId = "USER-ADMIN-01") =>
  useAuthStore.setState({
    user: {
      userId,
      username: "admin",
      fullName: "Admin",
      email: "admin@example.test",
      roles: ["System Admin"],
      status: "ACTIVE",
      lastLoginAt: null,
      mustChangePassword: false,
    },
    status: "authenticated",
    isAuthenticated: true,
    impersonatedRole: null,
  });
beforeAll(() => {
  vi.spyOn(Math, "random").mockReturnValue(0.05);
  activateMockAdapter();
});
beforeEach(() => {
  resetPricingMock();
  resetCustomerPriceMockStore();
  resetStandardPriceMockStore();
  login();
});
afterAll(() => {
  api.defaults.adapter = original;
  vi.restoreAllMocks();
});
const refusal = async (promise: Promise<unknown>, code: string) => {
  await expect(promise).rejects.toMatchObject({ code });
};
describe("mock pricing contracts", () => {
  it("threshold GET/PUT + paginated changes, no-op and version conflict", async () => {
    const before = await getThreshold();
    const after = await saveThreshold({
      version: before.version,
      thresholdPercent: 12.5,
      note: "Đổi ngưỡng",
    });
    expect(after.version).toBe(before.version + 1);
    expect((await getThresholdChanges(0, 10)).items[0]).toMatchObject({
      thresholdBefore: 10,
      thresholdAfter: 12.5,
      note: "Đổi ngưỡng",
    });
    expect(
      (await saveThreshold({ version: after.version, thresholdPercent: 12.5, note: "Không đổi" }))
        .version,
    ).toBe(after.version);
    await refusal(
      saveThreshold({ version: before.version, thresholdPercent: 15, note: "Cũ" }),
      "OPTIMISTIC_LOCK",
    );
  });
  it("plate fees CRUD, duplicate key, lookup specificity and retained changes", async () => {
    expect(await getPlateFees()).toEqual([]);
    const body = {
      productId: null,
      colourCount: null,
      amount: 300000,
      taxRatePercent: null,
      note: "Tạo",
    };
    const row = await createPlateFee(body);
    await refusal(createPlateFee(body), "PLATE_FEE_DEFAULT_DUPLICATE");
    expect(await lookupPlateFee(XANH_SKU, 2)).toMatchObject({
      defaultId: row.id,
      amount: 300000,
      taxRateFromDefault: false,
    });
    const updated = await updatePlateFee({
      id: row.id,
      body: { version: row.version, amount: 400000, taxRatePercent: 10, note: "Đổi giá" },
    });
    await refusal(deletePlateFee({ id: row.id, version: row.version }), "OPTIMISTIC_LOCK");
    await deletePlateFee({ id: row.id, version: updated.version });
    expect(await getPlateFees()).toEqual([]);
    expect((await getPlateChanges(0, 10)).items.map((c) => c.action)).toEqual([
      "DELETE",
      "UPDATE",
      "CREATE",
    ]);
    await refusal(
      deletePlateFee({ id: row.id, version: updated.version }),
      "PLATE_FEE_DEFAULT_NOT_FOUND",
    );
  });
  it("distance policy keeps versions; no-op writes nothing; invalid bands refused", async () => {
    const current = await getDistancePolicy();
    const body = {
      versionNo: current.versionNo,
      minimumFee: current.minimumFee + 1000,
      roundingStep: current.roundingStep,
      note: "Điều chỉnh",
      bands: current.bands.map(({ code, toKm, dropFee, pricePerM3, pricePerExtraKm }) => ({
        code,
        toKm,
        dropFee,
        pricePerM3,
        pricePerExtraKm,
      })),
    };
    const next = await saveDistancePolicy(body);
    expect(next.versionNo).toBe(current.versionNo + 1);
    expect((await getDistanceVersions(0, 10)).items.map((v) => v.versionNo)).toEqual([2, 1]);
    await refusal(saveDistancePolicy(body), "OPTIMISTIC_LOCK");
    const unchanged = await saveDistancePolicy({ ...body, versionNo: next.versionNo });
    expect(unchanged.versionNo).toBe(next.versionNo);
    await expect(
      api.put(A.policy, { ...body, bands: [{ code: "A", toKm: 1, dropFee: 0, pricePerM3: 0 }] }),
    ).rejects.toBeInstanceOf(ApiError);
  });
  it("origins GET/PUT optimistic locking and estimate statuses", async () => {
    const origin = (await getOrigins())[0];
    if (!origin) throw new Error("no warehouse");
    const body = {
      warehouseId: origin.warehouseId,
      latitude: null,
      longitude: null,
      geoSource: null,
      bandCode: null,
      batches: [{ volumeM3: 1, cartons: null }],
    };
    expect((await estimateDistance(body)).distanceStatus).toBe("NO_ORIGIN");
    const point = {
      version: null,
      address: "Điểm kho",
      latitude: 10.8,
      longitude: 106.7,
      geoSource: "GOONG" as const,
    };
    const saved = await saveOrigin({ warehouseId: origin.warehouseId, body: point });
    expect(saved.version).toBe(0);
    // Goong contract 04/12: the point is set once — any later PUT is 409, even with the current version.
    await refusal(
      saveOrigin({ warehouseId: origin.warehouseId, body: point }),
      "FREIGHT_ORIGIN_LOCKED",
    );
    await refusal(
      saveOrigin({ warehouseId: origin.warehouseId, body: { ...point, version: 0 } }),
      "FREIGHT_ORIGIN_LOCKED",
    );
    expect((await estimateDistance(body)).distanceStatus).toBe("NO_DESTINATION");
    const destination = { ...body, latitude: 10.9, longitude: 106.8, geoSource: "GOONG" as const };
    expect((await estimateDistance(destination)).distanceStatus).toBe("UNAVAILABLE");
    pricingMock.roadKm.set(JSON.stringify([10.8, 106.7, 10.9, 106.8]), 14);
    const road = await estimateDistance(destination);
    expect(road).toMatchObject({ distanceStatus: "ROAD", bandCode: "B", total: 200000 });
    expect(road.batches[0]).toMatchObject({
      volumeM3: 1,
      dropFee: 50000,
      volumeFee: 150000,
      extraKmFee: 0,
      subtotal: 200000,
      minimumApplied: false,
      fee: 200000,
    });
  });
  it("origin changes log: the first set is logged; a second set is locked and not logged", async () => {
    expect(await getOriginChanges()).toEqual([]);
    const origin = (await getOrigins())[0];
    if (!origin) throw new Error("no warehouse");
    const point = {
      address: "Điểm A",
      latitude: 10.8,
      longitude: 106.7,
      geoSource: "GOONG" as const,
    };
    const first = await saveOrigin({
      warehouseId: origin.warehouseId,
      body: { ...point, version: null },
    });
    await refusal(
      saveOrigin({
        warehouseId: origin.warehouseId,
        body: { ...point, address: "Điểm B", latitude: 10.9, version: first.version },
      }),
      "FREIGHT_ORIGIN_LOCKED",
    );
    const changes = await getOriginChanges();
    expect(changes).toHaveLength(1);
    expect(changes[0]).toMatchObject({
      warehouseId: origin.warehouseId,
      addressBefore: null,
      latitudeBefore: null,
      addressAfter: "Điểm A",
    });
  });
  it("Goong contract 04/12: a dragged pin (geoSource PIN) is accepted", async () => {
    const origin = (await getOrigins())[0];
    if (!origin) throw new Error("no warehouse");
    const saved = await saveOrigin({
      warehouseId: origin.warehouseId,
      body: {
        version: null,
        address: "Ghim",
        latitude: 10.81,
        longitude: 106.72,
        geoSource: "PIN",
      },
    });
    expect(saved).toMatchObject({ geoSource: "PIN", latitude: 10.81, version: 0 });
    const other = (await getOrigins())[1];
    if (!other) throw new Error("no second warehouse");
    // No origin yet + a non-null version → OPTIMISTIC_LOCK (BE contract).
    await refusal(
      saveOrigin({
        warehouseId: other.warehouseId,
        body: { version: 2, address: "Ghim", latitude: 10.8, longitude: 106.7, geoSource: "PIN" },
      }),
      "OPTIMISTIC_LOCK",
    );
    const estimate = await estimateDistance({
      warehouseId: origin.warehouseId,
      latitude: 10.9,
      longitude: 106.8,
      geoSource: "PIN",
      bandCode: null,
      batches: [{ volumeM3: 1, cartons: null }],
    });
    expect(estimate.distanceStatus).toBe("UNAVAILABLE");
  });
  it("Goong contract 04/12: a new warehouse gets its point right after it is created", async () => {
    resetWarehouseMockStore();
    const warehouse = await createWarehouse({
      prefix: "GM1",
      name: "Kho Goong",
      address: "1 Đường A, Phường B, Tỉnh C",
      returnAddress: null,
      mapUnit: "M",
      mapWidth: 10,
      mapHeight: 10,
    });
    expect((await getOrigins()).find((r) => r.warehouseId === warehouse.id)?.latitude).toBeNull();
    await setWarehouseOrigin({
      warehouseId: warehouse.id,
      body: { version: null, address: "Ghim", latitude: 10.8, longitude: 106.7, geoSource: "PIN" },
    });
    expect((await getOrigins()).find((r) => r.warehouseId === warehouse.id)).toMatchObject({
      warehouseCode: "GM1",
      latitude: 10.8,
      geoSource: "PIN",
    });
  });
  it("manual band, per-batch minimum, rounding, cartons and extra km", async () => {
    const body = {
      warehouseId: null,
      latitude: null,
      longitude: null,
      geoSource: null,
      bandCode: "A",
      batches: [
        { volumeM3: 0.01, cartons: null },
        { volumeM3: 1.001, cartons: null },
      ],
    };
    const result = await estimateDistance(body);
    expect(result.bandChosenByHand).toBe(true);
    expect(result.batches.map((r) => r.fee)).toEqual([50000, 151000]);
    const skuResult = await estimateDistance({
      ...body,
      batches: [{ volumeM3: null, cartons: { [XANH_SKU]: 10 } }],
    });
    expect(skuResult.batches[0]?.volumeM3).toBeCloseTo(0.3);
  });
  it("như BE: không kho không mốc → 400; mốc mở / mốc lạ chọn tay → 400 trên bandCode", async () => {
    const body = {
      warehouseId: null,
      latitude: null,
      longitude: null,
      geoSource: null,
      bandCode: null,
      batches: [{ volumeM3: 1, cartons: null }],
    };
    await expect(estimateDistance(body)).rejects.toMatchObject({
      status: 400,
      code: "VALIDATION_FAILED",
    });
    await expect(estimateDistance({ ...body, bandCode: "C" })).rejects.toMatchObject({
      fieldCodes: { bandCode: "OpenBandByHand" },
    });
    await expect(estimateDistance({ ...body, bandCode: "Z" })).rejects.toMatchObject({
      fieldCodes: { bandCode: "Unknown" },
    });
  });
  it("quote price-check at line cartons, source, floor and verdict; no data is saved", async () => {
    const body = {
      customerId: WF02_DEMO_CUSTOMER_ID,
      lines: [{ sku: XANH_SKU, cartons: 20, cartonPrice: 1_000_000 }],
    };
    const result = await checkLinePrices(body);
    expect(result.lines[0]).toMatchObject({
      referenceSource: "CUSTOMER_PRICE",
      verdict: "BELOW_FLOOR",
      needsApproval: true,
    });
    const reference = result.lines[0]?.referenceCartonPrice;
    if (reference == null) throw new Error("no reference");
    const within = await checkLinePrices({
      ...body,
      lines: [{ ...body.lines[0], sku: XANH_SKU, cartons: 20, cartonPrice: reference }],
    });
    expect(within.lines[0]?.verdict).toBe("WITHIN");
    const blank = await checkLinePrices({
      ...body,
      lines: [{ sku: XANH_SKU, cartons: 20, cartonPrice: null }],
    });
    expect(blank.lines[0]?.verdict).toBe("NOT_PRICED");
  });
  it("READ/UPDATE are checked by mock, unknown staff denied", async () => {
    login("unknown");
    await refusal(getThreshold(), "FORBIDDEN");
    await refusal(getDistancePolicy(), "FORBIDDEN");
  });
  it("price-check falls back to standard; reports divisibility and absence of all references", async () => {
    deleteCustomerPrice(WF02_DEMO_CUSTOMER_ID, XANH_SKU);
    const request = {
      customerId: WF02_DEMO_CUSTOMER_ID,
      lines: [{ sku: XANH_SKU, cartons: 20, cartonPrice: 1250001 }],
    };
    const standard = await checkLinePrices(request);
    expect(standard.lines[0]).toMatchObject({
      referenceSource: "STANDARD_PRICE",
      referenceUnitPrice: 1250,
      referenceCartonPrice: 1250000,
      floorUnitPrice: 1125,
      floorCartonPrice: 1125000,
      cartonPriceDivisible: false,
    });
    deleteStandardPrice(DEMO_CUP_VARIANT.sku);
    expect((await checkLinePrices(request)).lines[0]).toMatchObject({
      referenceSource: null,
      verdict: "NO_REFERENCE",
      needsApproval: true,
    });
  });
});
