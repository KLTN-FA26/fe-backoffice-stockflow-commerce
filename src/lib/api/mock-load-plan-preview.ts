/**
 * Mock của "tính thử rồi mới lưu" (XEP-THU), theo BE `LoadPlanController` / `LoadPlanService`: tính trên BẢN SAO kế hoạch
 * (kế hoạch thật, `version`, xe, kiện không đổi), giữ kết quả theo `previewId` (mỗi kế hoạch một bản, sống 30 phút), rồi
 * "lưu" áp đúng bản sao đó vào kế hoạch thật nếu kế hoạch còn ở `version` lúc tính.
 */

import { LOAD_PLAN_SELECTION_MODES } from "@/constants";

import * as ops from "./mock-load-plan-ops";
import { getMockPreviews } from "./mock-load-plan-store";
import { layoutView, planDetail } from "./mock-load-plan-view";
import { fail, noContent, ok } from "./mock-route-utils";

import type { LoadPlanSelectionMode } from "@/constants";
import type { MockResponseShape } from "./mock-route-utils";
import type { MockPlan, MockPreview } from "./mock-load-plan-store";

/** BE `stockflow.fulfillment.load-planning.preview-ttl` (owner XT-3). */
const PREVIEW_TTL_MS = 30 * 60 * 1000;

let serial = 0;

const strings = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : [];

/** Phản hồi `Preview`: `plan.version` = `baseVersion`, bố cục mọi xe của bản sao. */
function previewView(entry: MockPreview) {
  return {
    previewId: entry.previewId,
    kind: entry.kind,
    ...(entry.vehicleSeq === null ? {} : { vehicleSeq: entry.vehicleSeq }),
    baseVersion: entry.baseVersion,
    expiresAt: entry.expiresAt,
    plan: { ...planDetail(entry.result), version: entry.baseVersion },
    layouts: entry.result.vehicles.map(layoutView),
  };
}

function keep(
  plan: MockPlan,
  result: MockPlan,
  kind: MockPreview["kind"],
  vehicleSeq: number | null,
) {
  const previews = getMockPreviews();
  // Mỗi kế hoạch một bản tính còn sống: bản mới thay bản cũ
  for (const [id, old] of previews) if (old.loadPlanId === plan.loadPlanId) previews.delete(id);
  serial += 1;
  const entry: MockPreview = {
    previewId: `00000000-0000-4000-8000-0000000d${String(serial).padStart(4, "0")}`,
    loadPlanId: plan.loadPlanId,
    kind,
    vehicleSeq,
    baseVersion: plan.version,
    expiresAt: new Date(Date.now() + PREVIEW_TTL_MS).toISOString(),
    result,
  };
  previews.set(entry.previewId, entry);
  return ok(previewView(entry));
}

/** `POST …/previews`: cả kế hoạch, tuỳ chọn kèm đầu vào mới (kiểm như `PUT …/inputs`). */
export function previewPlan(plan: MockPlan, body: Record<string, unknown>): MockResponseShape {
  const copy = structuredClone(plan);
  const inputs = body.inputs;
  const kind = inputs && typeof inputs === "object" ? "PLAN_WITH_INPUTS" : "PLAN";
  if (inputs && typeof inputs === "object") {
    const given = inputs as Record<string, unknown>;
    const mode: LoadPlanSelectionMode | undefined =
      given.selectionMode === undefined
        ? plan.selectionMode
        : LOAD_PLAN_SELECTION_MODES.find((m) => m === given.selectionMode);
    if (!mode)
      return fail(400, "VALIDATION_FAILED", "Invalid request data", [
        { field: "inputs.selectionMode", message: "unknown selection mode" },
      ]);
    const refused = ops.setInputs(copy, {
      shipmentIds: strings(given.shipmentIds),
      vehicleTypeIds: strings(given.vehicleTypeIds),
      selectionMode: mode,
    });
    if (refused) return refused;
  }
  return ops.calculate(copy) ?? keep(plan, copy, kind, null);
}

/** `POST …/vehicles/{seq}/previews`: một xe, tuỳ chọn thêm kiện từ khay. */
export function previewVehicle(
  plan: MockPlan,
  seq: number,
  body: Record<string, unknown>,
): MockResponseShape {
  const copy = structuredClone(plan);
  return (
    ops.recalculateVehicle(copy, seq, strings(body.addPackageIds)) ??
    keep(plan, copy, "VEHICLE", seq)
  );
}

/** `POST …/previews/{previewId}/acceptance`: áp đúng bản đã xem. */
export function acceptPreview(
  plan: MockPlan,
  previewId: string,
  expectedVersion: unknown,
): MockResponseShape {
  const previews = getMockPreviews();
  const entry = previews.get(previewId);
  if (!entry || entry.loadPlanId !== plan.loadPlanId || Date.parse(entry.expiresAt) <= Date.now())
    return fail(
      404,
      "LOAD_PLAN_PREVIEW_NOT_FOUND",
      "No such calculation preview: it expired, was discarded or saved",
    );
  if (expectedVersion !== plan.version)
    return fail(409, "OPTIMISTIC_LOCK", `Load plan ${plan.code} changed meanwhile; reload it`);
  if (entry.baseVersion !== plan.version)
    return fail(
      409,
      "LOAD_PLAN_PREVIEW_STALE",
      "The load plan changed since this preview was calculated",
    );
  const { loadPlanId: _id, version: _version, ...applied } = entry.result;
  Object.assign(plan, applied);
  plan.version += 1;
  previews.delete(previewId);
  return ok(planDetail(plan));
}

/** `DELETE …/previews/{previewId}`: 204, cả khi không còn. */
export function discardPreview(plan: MockPlan, previewId: string): MockResponseShape {
  const previews = getMockPreviews();
  if (previews.get(previewId)?.loadPlanId === plan.loadPlanId) previews.delete(previewId);
  return noContent();
}
