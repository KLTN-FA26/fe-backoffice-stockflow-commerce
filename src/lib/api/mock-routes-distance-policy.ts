import { SETTINGS_MESSAGES as M } from "@/constants/labels-settings";
import { FREIGHT_BUDGET_SETTING_PERMISSIONS as P } from "@/constants/permissions";
import { FREIGHT_DISTANCE_API as A } from "@/constants/freight-distance";
import { FREIGHT_DISTANCE_STATUS } from "@/constants/statuses";

import { estimateInput, policyInput } from "@/features/freight-settings/distance-schemas";

import { registerMockRoute } from "./mock-adapter";
import { pricingMock as db } from "./mock-pricing-store";
import { wf02Sku } from "./mock-quote-seed";
import {
  bodyOf,
  fail,
  ok,
  optimisticLock,
  pageOf,
  queryOf,
  validationFailed,
} from "./mock-route-utils";
import { MOCK_CARTON_SPEC } from "./mock-routes-carton-check-store";
import { permissionGuard as pricingGuard } from "./mock-permission-guard";
import { getWarehouseStore } from "./mock-warehouse-store";

import type { DistancePolicy } from "@/features/freight-settings/distance-types";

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
      // Gộp địa chỉ kho 05/12: km tính từ toạ độ địa chỉ kho; kho chưa có toạ độ → NO_ORIGIN.
      const warehouse = b.warehouseId
        ? getWarehouseStore().warehouses.get(b.warehouseId)
        : undefined;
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
