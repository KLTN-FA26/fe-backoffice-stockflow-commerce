/**
 * Contract mock "tính thử rồi mới lưu" (XEP-THU; BE `LoadPlanController` `…/previews`): chạy handler mock thật rồi đọc bằng
 * schema FE. Mock phải giữ đúng hợp đồng: tính KHÔNG đổi kế hoạch / version, lưu áp đúng kết quả đã xem khi còn đúng version,
 * 404 LOAD_PLAN_PREVIEW_NOT_FOUND, 409 LOAD_PLAN_PREVIEW_STALE / OPTIMISTIC_LOCK, bỏ là 204 và idempotent.
 */

import { beforeEach, describe, expect, it } from "vitest";

import { resetLoadPlanMockStore } from "@/lib/api/mock-load-plan-store";
import { resetVehicleTypeMockStore } from "@/lib/api/mock-vehicle-type-store";

import {
  DISPATCHER,
  PATH,
  SEED,
  VIEWER,
  actAs,
  call,
  errorCode,
} from "./__fixtures__/mock-contract";
import { beLayoutListSchema, bePlanDetailSchema, bePlanPreviewSchema } from "./plan-schemas";

beforeEach(() => {
  resetLoadPlanMockStore();
  resetVehicleTypeMockStore();
  actAs(DISPATCHER);
});

const URL = `${PATH}/${SEED.planned}`;
const detail = async () => bePlanDetailSchema.parse((await call("GET", URL)).data);
const layouts = async () => beLayoutListSchema.parse((await call("GET", `${URL}/layouts`)).data);

async function preview(body: Record<string, unknown> = {}) {
  const before = await detail();
  const res = await call("POST", `${URL}/previews`, { expectedVersion: before.version, ...body });
  return { before, res };
}

describe("POST …/previews (mock)", () => {
  it("answers a Preview the FE schema reads, and changes nothing: version, vehicles and layouts stay", async () => {
    const savedLayouts = await layouts();
    const { before, res } = await preview();
    expect(res.status).toBe(200);
    const result = bePlanPreviewSchema.parse(res.data);
    expect(result.kind).toBe("PLAN");
    expect(result.baseVersion).toBe(before.version);
    expect(result.plan.version).toBe(before.version);
    expect(result.plan.status).toBe("PLANNED");
    expect(result.layouts).toHaveLength(result.plan.vehicles.length);
    expect(Date.parse(result.expiresAt)).toBeGreaterThan(Date.now());
    expect(await detail()).toEqual(before);
    expect(await layouts()).toEqual(savedLayouts);
  });

  it("with inputs it is PLAN_WITH_INPUTS and the stored plan keeps its old inputs and PLANNED status", async () => {
    const before = await detail();
    const { res } = await preview({
      inputs: {
        shipmentIds: before.shipments.map((s) => s.shipmentId),
        vehicleTypeIds: before.vehicleTypes.map((t) => t.vehicleTypeId),
        selectionMode: "FEWEST_VEHICLES",
      },
    });
    expect(bePlanPreviewSchema.parse(res.data).kind).toBe("PLAN_WITH_INPUTS");
    const after = await detail();
    expect(after.selectionMode).toBe(before.selectionMode);
    expect(after.status).toBe("PLANNED");
    expect(after.vehicles).toEqual(before.vehicles);
  });

  it("409 OPTIMISTIC_LOCK on another version, 403 without :UPDATE, 404 for an unknown plan", async () => {
    const before = await detail();
    const stale = await call("POST", `${URL}/previews`, { expectedVersion: before.version + 1 });
    expect(stale.status).toBe(409);
    expect(errorCode(stale)).toBe("OPTIMISTIC_LOCK");
    actAs(VIEWER);
    expect(
      (await call("POST", `${URL}/previews`, { expectedVersion: before.version })).status,
    ).toBe(403);
    actAs(DISPATCHER);
    const missing = await call("POST", `${PATH}/00000000-0000-4000-8000-00000000dead/previews`, {
      expectedVersion: 0,
    });
    expect(errorCode(missing)).toBe("LOAD_PLAN_NOT_FOUND");
  });
});

describe("POST …/vehicles/{seq}/previews (mock)", () => {
  it("a Preview of kind VEHICLE with vehicleSeq; the stored plan is unchanged; unknown seq is 404", async () => {
    const before = await detail();
    const res = await call("POST", `${URL}/vehicles/1/previews`, {
      expectedVersion: before.version,
    });
    const result = bePlanPreviewSchema.parse(res.data);
    expect(result).toMatchObject({ kind: "VEHICLE", vehicleSeq: 1 });
    expect(await detail()).toEqual(before);
    const missing = await call("POST", `${URL}/vehicles/99/previews`, {
      expectedVersion: before.version,
    });
    expect(errorCode(missing)).toBe("LOAD_PLAN_VEHICLE_NOT_FOUND");
  });
});

describe("POST …/previews/{previewId}/acceptance and DELETE (mock)", () => {
  it("saves exactly the result that was shown, one version up, and the preview is gone after", async () => {
    const { before, res } = await preview();
    const shown = bePlanPreviewSchema.parse(res.data);
    const accepted = await call("POST", `${URL}/previews/${shown.previewId}/acceptance`, {
      expectedVersion: shown.baseVersion,
    });
    expect(accepted.status).toBe(200);
    const saved = bePlanDetailSchema.parse(accepted.data);
    expect(saved.version).toBe(before.version + 1);
    expect(saved.vehicles.map((v) => [v.seq, v.packageCount])).toEqual(
      shown.plan.vehicles.map((v) => [v.seq, v.packageCount]),
    );
    expect(await detail()).toEqual(saved);
    const again = await call("POST", `${URL}/previews/${shown.previewId}/acceptance`, {
      expectedVersion: saved.version,
    });
    expect(again.status).toBe(404);
    expect(errorCode(again)).toBe("LOAD_PLAN_PREVIEW_NOT_FOUND");
  });

  it("409 LOAD_PLAN_PREVIEW_STALE when the plan moved on, and 409 OPTIMISTIC_LOCK for a wrong expectedVersion", async () => {
    const { res } = await preview();
    const shown = bePlanPreviewSchema.parse(res.data);
    const wrong = await call("POST", `${URL}/previews/${shown.previewId}/acceptance`, {
      expectedVersion: shown.baseVersion + 5,
    });
    expect(errorCode(wrong)).toBe("OPTIMISTIC_LOCK");
    // Someone changes the plan (a direct recalculation): the preview no longer describes it
    const now = await detail();
    await call("POST", `${URL}/calculation`, { expectedVersion: now.version });
    const moved = await detail();
    const stale = await call("POST", `${URL}/previews/${shown.previewId}/acceptance`, {
      expectedVersion: moved.version,
    });
    expect(stale.status).toBe(409);
    expect(errorCode(stale)).toBe("LOAD_PLAN_PREVIEW_STALE");
  });

  it("a new preview replaces the older one of the same plan", async () => {
    const first = bePlanPreviewSchema.parse((await preview()).res.data);
    const second = bePlanPreviewSchema.parse((await preview()).res.data);
    const old = await call("POST", `${URL}/previews/${first.previewId}/acceptance`, {
      expectedVersion: first.baseVersion,
    });
    expect(errorCode(old)).toBe("LOAD_PLAN_PREVIEW_NOT_FOUND");
    expect(
      (
        await call("POST", `${URL}/previews/${second.previewId}/acceptance`, {
          expectedVersion: second.baseVersion,
        })
      ).status,
    ).toBe(200);
  });

  it("DELETE is 204, also twice, and a deleted preview cannot be saved", async () => {
    const shown = bePlanPreviewSchema.parse((await preview()).res.data);
    expect((await call("DELETE", `${URL}/previews/${shown.previewId}`)).status).toBe(204);
    expect((await call("DELETE", `${URL}/previews/${shown.previewId}`)).status).toBe(204);
    const accepted = await call("POST", `${URL}/previews/${shown.previewId}/acceptance`, {
      expectedVersion: shown.baseVersion,
    });
    expect(errorCode(accepted)).toBe("LOAD_PLAN_PREVIEW_NOT_FOUND");
  });
});
