import { MARGIN_POLICY_PERMISSIONS as P } from "@/constants";
import { MARGIN_POLICY_API as A } from "@/constants/margin-policy";

import { registerMockRoute } from "./mock-adapter";
import { saveMockMarginDefaults, saveMockTypePair, currentPolicy } from "./mock-cost-store";
import { mockMarginImpact } from "./mock-margin-impact";
import { pairRefusal, refused, settingsRefusal } from "./mock-margin-policy-rules";
import { logMarginChange, marginMock as db, marginPolicyView } from "./mock-margin-policy-store";
import { permissionGuard as guard } from "./mock-permission-guard";
import {
  bodyOf,
  fail,
  noContent,
  ok,
  optimisticLock,
  pageOf,
  pathParams,
  queryOf,
} from "./mock-route-utils";
import { currentActor } from "./mock-routes-fulfillment-store";

/**
 * Mirrors `MarginPolicyController` / `MarginPolicyService` (BE origin/develop, PR #680). The policy is the mock cost
 * store's, so what is saved here moves the floor and suggested price the quote's price check reads.
 */

const note = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);
const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));

const SETTINGS = [
  ["suggestedPriceStep", "SUGGESTED_PRICE_STEP"],
  ["costValidityDays", "COST_VALIDITY_DAYS"],
  ["costExpiryNoticeDays", "COST_EXPIRY_NOTICE_DAYS"],
  ["costRequestDueHours", "COST_REQUEST_DUE_HOURS"],
  ["priceReviewDueHours", "PRICE_REVIEW_DUE_HOURS"],
] as const;

async function updateDefault(b: Record<string, unknown>) {
  const refusal = pairRefusal(b.minMarkupPercent, b.targetMarkupPercent) ?? settingsRefusal(b);
  if (refusal) return refusal;
  const d = currentPolicy().defaults;
  if (b.version !== d.version) return optimisticLock();
  const why = note(b.note);
  const moves: Parameters<typeof logMarginChange>[0][] = [];
  if (b.minMarkupPercent !== d.minMarkupPercent || b.targetMarkupPercent !== d.targetMarkupPercent)
    moves.push({
      layer: "DEFAULT",
      field: "MARKUP",
      minBefore: d.minMarkupPercent,
      targetBefore: d.targetMarkupPercent,
      minAfter: b.minMarkupPercent as number,
      targetAfter: b.targetMarkupPercent as number,
    });
  for (const [key, field] of SETTINGS)
    if (b[key] !== d[key])
      moves.push({ layer: "DEFAULT", field, valueBefore: d[key], valueAfter: b[key] as number });
  const time = (b.costDigestTime as string).slice(0, 5);
  if (minutes(time) !== minutes(d.costDigestTime))
    moves.push({
      layer: "DEFAULT",
      field: "COST_DIGEST_TIME",
      valueBefore: minutes(d.costDigestTime),
      valueAfter: minutes(time),
    });
  if (moves.length === 0) return ok(marginPolicyView());
  for (const move of moves) await logMarginChange({ ...move, note: why });
  const { useAuthStore } = await import("@/lib/auth/auth-store");
  const actor = await currentActor();
  saveMockMarginDefaults({
    minMarkupPercent: b.minMarkupPercent as number,
    targetMarkupPercent: b.targetMarkupPercent as number,
    suggestedPriceStep: b.suggestedPriceStep as number,
    costValidityDays: b.costValidityDays as number,
    costExpiryNoticeDays: b.costExpiryNoticeDays as number,
    costDigestTime: time,
    costRequestDueHours: b.costRequestDueHours as number,
    priceReviewDueHours: b.priceReviewDueHours as number,
    version: d.version + 1,
    updatedBy: actor.userId,
    updatedByName: useAuthStore.getState().user?.fullName ?? null,
    updatedAt: new Date().toISOString(),
  });
  return ok(marginPolicyView());
}

const typeOf = (id: string | undefined) => db.types.find((t) => t.printProductTypeId === id);
const typeMissing = () =>
  fail(404, "PRINT_PRODUCT_TYPE_NOT_FOUND", "Không tìm thấy loại sản phẩm in");

async function putType(typeId: string | undefined, b: Record<string, unknown>) {
  const type = typeOf(typeId);
  const refusal = pairRefusal(b.minMarkupPercent, b.targetMarkupPercent);
  if (refusal) return refusal;
  if (!type) return typeMissing();
  const before = currentPolicy().typePairs.get(type.printProductTypeId) ?? null;
  const version = b.version ?? null;
  if (before === null ? version !== null : version !== before.version) return optimisticLock();
  const min = b.minMarkupPercent as number;
  const target = b.targetMarkupPercent as number;
  if (before && before.minMarkupPercent === min && before.targetMarkupPercent === target)
    return ok({ ...type, pair: before });
  const pair = {
    minMarkupPercent: min,
    targetMarkupPercent: target,
    version: before ? before.version + 1 : 0,
  };
  saveMockTypePair(type.printProductTypeId, pair);
  await logMarginChange({
    layer: "PRODUCT_TYPE",
    field: "MARKUP",
    printProductTypeId: type.printProductTypeId,
    printProductTypeName: type.name,
    minBefore: before?.minMarkupPercent ?? null,
    targetBefore: before?.targetMarkupPercent ?? null,
    minAfter: min,
    targetAfter: target,
    note: note(b.note),
  });
  return ok({ ...type, pair });
}

async function deleteType(typeId: string | undefined, q: URLSearchParams) {
  const type = typeOf(typeId);
  const pair = type ? currentPolicy().typePairs.get(type.printProductTypeId) : undefined;
  if (!type || !pair) return typeMissing();
  if (Number(q.get("version")) !== pair.version) return optimisticLock();
  saveMockTypePair(type.printProductTypeId, null);
  await logMarginChange({
    layer: "PRODUCT_TYPE",
    field: "MARKUP",
    printProductTypeId: type.printProductTypeId,
    printProductTypeName: type.name,
    minBefore: pair.minMarkupPercent,
    targetBefore: pair.targetMarkupPercent,
    note: note(q.get("note")),
  });
  return noContent();
}

/** BE `impact`: validated like the BE, measured over the mock's draft quotes (`mockMarginImpact`). */
function impact(b: Record<string, unknown>) {
  if (!["DEFAULT", "PRODUCT_TYPE", "SKU"].includes(String(b.layer)))
    return refused("layer", "The layer is required");
  const refusal = pairRefusal(b.minMarkupPercent, b.targetMarkupPercent);
  if (refusal) return refusal;
  if (b.layer === "PRODUCT_TYPE" && !typeOf(String(b.key))) return typeMissing();
  if (b.layer === "SKU") return fail(404, "COST_SHEET_NOT_FOUND", "Không tìm thấy bảng giá vốn");
  return ok(
    mockMarginImpact({
      layer: b.layer as "DEFAULT" | "PRODUCT_TYPE",
      key: typeof b.key === "string" ? b.key : null,
      minMarkupPercent: b.minMarkupPercent as number,
      targetMarkupPercent: b.targetMarkupPercent as number,
      suggestedPriceStep: typeof b.suggestedPriceStep === "number" ? b.suggestedPriceStep : null,
    }),
  );
}

/** `GET .../changes`: newest first, `layer` and the `[from, to]` instants as the BE filters them. */
function changes(q: URLSearchParams) {
  const layer = q.get("layer");
  const from = q.get("from") ? Date.parse(q.get("from") ?? "") : null;
  const to = q.get("to") ? Date.parse(q.get("to") ?? "") : null;
  const rows = db.changes.filter((c) => {
    const at = Date.parse(c.changedAt);
    return (
      (!layer || c.layer === layer) && (from === null || at >= from) && (to === null || at <= to)
    );
  });
  return ok(pageOf(rows, Number(q.get("page") ?? 0), Number(q.get("size") ?? 20)));
}

export function registerMarginPolicyMockRoutes() {
  registerMockRoute("GET", A.policy, () => guard(P.read, () => ok(marginPolicyView())));
  registerMockRoute("PUT", A.defaults, (c) => guard(P.update, () => updateDefault(bodyOf(c))));
  registerMockRoute("PUT", A.productType(":typeId"), (c) =>
    guard(P.update, () => putType(pathParams(c).typeId, bodyOf(c))),
  );
  registerMockRoute("DELETE", A.productType(":typeId"), (c) =>
    guard(P.update, () => deleteType(pathParams(c).typeId, queryOf(c))),
  );
  registerMockRoute("POST", A.impact, (c) => guard(P.update, () => impact(bodyOf(c))));
  registerMockRoute("GET", A.changes, (c) => guard(P.read, () => changes(queryOf(c))));
}
