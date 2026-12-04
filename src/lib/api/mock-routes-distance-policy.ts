import { PRICING_MESSAGES as M } from "@/constants/labels-pricing-settings";
import { FREIGHT_BUDGET_SETTING_PERMISSIONS as P } from "@/constants/permissions";
import { PRICING_API as A } from "@/constants/pricing-settings";
import { FREIGHT_DISTANCE_STATUS } from "@/constants/statuses";

import {
  estimateInput,
  originInput,
  policyInput,
} from "@/features/freight-settings/distance-schemas";

import { registerMockRoute } from "./mock-adapter";
import { getDispatchState } from "./mock-dispatch-store";
import { pricingMock as db } from "./mock-pricing-store";
import { wf02Sku } from "./mock-quote-seed";
import {
  bodyOf,
  fail,
  ok,
  optimisticLock,
  pageOf,
  pathParams,
  queryOf,
  validationFailed,
} from "./mock-route-utils";
import { MOCK_CARTON_SPEC } from "./mock-routes-carton-check-store";
import { pricingGuard } from "./mock-routes-pricing";
import { getWarehouseStore } from "./mock-warehouse-store";

import type { DistancePolicy, Origin } from "@/features/freight-settings/distance-types";

async function origins(): Promise<Origin[]> {
  const state = await getDispatchState();
  const known = new Map(state.warehouseNames);
  // Kho tạo ở màn danh mục kho (store module 06) cũng có điểm xuất phát — BO đặt ngay sau khi tạo.
  for (const w of getWarehouseStore().warehouses.values())
    if (!known.has(w.id)) known.set(w.id, { code: w.prefix, name: w.name, address: w.address });
  return [...known].map(
    ([warehouseId, w]) =>
      db.origins.get(warehouseId) ?? {
        warehouseId,
        warehouseCode: w.code,
        warehouseName: w.name,
        address: null,
        latitude: null,
        longitude: null,
        geoSource: null,
        version: null,
        updatedAt: null,
        updatedByName: null,
      },
  );
}
const current = () => db.policies[0];
export function registerDistancePolicyMockRoutes() {
  registerMockRoute("GET", A.policy, () => pricingGuard(P.read, () => ok(current())));
  registerMockRoute("GET", A.versions, (c) =>
    pricingGuard(P.read, () => {
      const q = queryOf(c);
      return ok(pageOf(db.policies, Number(q.get("page") ?? 0), Number(q.get("size") ?? 10)));
    }),
  );
  registerMockRoute("PUT", A.policy, (c) =>
    pricingGuard(P.update, async () => {
      const input = policyInput.safeParse(bodyOf(c));
      if (!input.success)
        return validationFailed(
          input.error.issues[0]?.path.join(".") ?? "bands",
          input.error.issues[0]?.message ?? M.bands,
        );
      const b = input.data;
      const before = current();
      if (!before || before.versionNo !== b.versionNo) return optimisticLock();
      const figures = (p: DistancePolicy) =>
        JSON.stringify([
          p.minimumFee,
          p.roundingStep,
          p.bands.map(({ code, toKm, dropFee, pricePerM3, pricePerExtraKm }) => ({
            code,
            toKm,
            dropFee,
            pricePerM3,
            pricePerExtraKm,
          })),
        ]);
      let fromKm = 0;
      const bands = b.bands.map((band, index) => {
        const row = { ...band, bandNo: index + 1, fromKm };
        fromKm = band.toKm ?? fromKm;
        return row;
      });
      const { useAuthStore } = await import("@/lib/auth/auth-store");
      const policy: DistancePolicy = {
        ...b,
        bands,
        id: crypto.randomUUID(),
        versionNo: before.versionNo + 1,
        savedAt: new Date().toISOString(),
        savedByName: useAuthStore.getState().user?.fullName ?? null,
      };
      if (figures(policy) === figures(before)) return ok(before);
      db.policies.unshift(policy);
      return ok(policy);
    }),
  );
  registerMockRoute("GET", A.origins, () => pricingGuard(P.read, async () => ok(await origins())));
  registerMockRoute("GET", A.originChanges, () =>
    pricingGuard(P.read, () => ok(db.originChanges.slice(0, 200))),
  );
  registerMockRoute("PUT", `${A.origins}/:warehouseId`, (c) =>
    pricingGuard(P.update, async () => {
      const warehouseId = pathParams(c).warehouseId;
      const before = (await origins()).find((r) => r.warehouseId === warehouseId);
      if (!before) return fail(404, "WAREHOUSE_NOT_FOUND", "Không tìm thấy kho");
      // Hợp đồng Goong 04/12: điểm đặt một lần — kho đã có điểm thì 409, trước cả kiểm version.
      if (before.latitude !== null)
        return fail(409, "FREIGHT_ORIGIN_LOCKED", "Warehouse departure point is already set");
      const parsed = originInput.safeParse(bodyOf(c));
      if (!parsed.success) return validationFailed("latitude", M.point);
      if (parsed.data.version !== before.version) return optimisticLock();
      const { useAuthStore } = await import("@/lib/auth/auth-store");
      const row = {
        ...before,
        ...parsed.data,
        version: before.version === null ? 0 : before.version + 1,
        updatedAt: new Date().toISOString(),
        updatedByName: useAuthStore.getState().user?.fullName ?? null,
      };
      db.origins.set(before.warehouseId, row);
      db.originChanges.unshift({
        warehouseId: before.warehouseId,
        addressBefore: before.address,
        latitudeBefore: before.latitude,
        longitudeBefore: before.longitude,
        addressAfter: row.address,
        latitudeAfter: row.latitude,
        longitudeAfter: row.longitude,
        changedBy: useAuthStore.getState().user?.userId ?? null,
        changedByName: row.updatedByName,
        changedAt: row.updatedAt,
      });
      return ok(row);
    }),
  );
  registerMockRoute("POST", A.estimate, (c) =>
    pricingGuard(P.read, async () => {
      const input = estimateInput.safeParse(bodyOf(c));
      if (!input.success) return validationFailed("batches", M.batch);
      const b = input.data;
      const policy = current();
      if (!policy) return fail(404, "NOT_FOUND", M.failed);
      // BE `FreightDistancePolicyService.estimate`: no band and no warehouse → 400 (no field named).
      if (!b.bandCode && !b.warehouseId)
        return fail(400, "VALIDATION_FAILED", "Name the warehouse, or choose a band");
      const warehouse = (await origins()).find((r) => r.warehouseId === b.warehouseId);
      const key = JSON.stringify([
        warehouse?.latitude,
        warehouse?.longitude,
        b.latitude,
        b.longitude,
      ]);
      const km = b.bandCode ? null : (db.roadKm.get(key) ?? null);
      const distanceStatus = b.bandCode
        ? null
        : warehouse?.latitude == null
          ? FREIGHT_DISTANCE_STATUS.NO_ORIGIN
          : b.latitude === null
            ? FREIGHT_DISTANCE_STATUS.NO_DESTINATION
            : km === null
              ? FREIGHT_DISTANCE_STATUS.UNAVAILABLE
              : FREIGHT_DISTANCE_STATUS.ROAD;
      const band = b.bandCode
        ? policy.bands.find((r) => r.code === b.bandCode)
        : km !== null
          ? policy.bands.find((r) => r.toKm === null || km <= r.toKm)
          : undefined;
      // BE `FreightDistancePricing.price`: a band the policy has not (`Unknown`), or the open band priced per extra km,
      // which needs a distance (`OpenBandByHand`), on field `bandCode`.
      if (b.bandCode && !band)
        return fail(400, "VALIDATION_FAILED", "Invalid request data", [
          { field: "bandCode", message: M.code, code: "Unknown" },
        ]);
      if (b.bandCode && band && (band.pricePerExtraKm ?? 0) > 0)
        return fail(400, "VALIDATION_FAILED", "Invalid request data", [
          {
            field: "bandCode",
            message: `Band ${band.code} charges per km beyond ${band.fromKm} km: it cannot be chosen by hand, without a distance`,
            code: "OpenBandByHand",
          },
        ]);
      if (!band)
        return ok({
          policyId: policy.id,
          distanceStatus,
          distanceKm: null,
          policyVersionNo: null,
          bandCode: null,
          bandChosenByHand: false,
          minimumFee: null,
          roundingStep: null,
          batches: [],
          total: null,
        });
      const batches = [];
      for (const [i, batch] of b.batches.entries()) {
        let volumeM3 = batch.volumeM3;
        if (volumeM3 === null) {
          volumeM3 = 0;
          for (const [sku, cartons] of Object.entries(batch.cartons ?? {})) {
            if (!wf02Sku(sku))
              return fail(409, "CARTON_SPEC_MISSING", "SKU chưa có quy cách thùng");
            volumeM3 +=
              ((MOCK_CARTON_SPEC.lengthCm * MOCK_CARTON_SPEC.widthCm * MOCK_CARTON_SPEC.heightCm) /
                1_000_000) *
              cartons;
          }
        }
        const dropFee = band.dropFee;
        const volumeFee = band.pricePerM3 * volumeM3;
        const extraKmFee =
          km === null ? 0 : (band.pricePerExtraKm ?? 0) * Math.max(0, km - band.fromKm);
        const subtotal = dropFee + volumeFee + extraKmFee;
        const minimumApplied = subtotal < policy.minimumFee;
        const fee =
          Math.ceil(Math.max(policy.minimumFee, subtotal) / policy.roundingStep) *
          policy.roundingStep;
        batches.push({
          batchNo: i + 1,
          volumeM3,
          dropFee,
          volumeFee,
          extraKmFee,
          subtotal,
          minimumApplied,
          fee,
        });
      }
      return ok({
        policyId: policy.id,
        distanceStatus,
        distanceKm: km,
        policyVersionNo: policy.versionNo,
        bandCode: band.code,
        bandChosenByHand: !!b.bandCode,
        minimumFee: policy.minimumFee,
        roundingStep: policy.roundingStep,
        batches,
        total: batches.reduce((sum, r) => sum + r.fee, 0),
      });
    }),
  );
}
