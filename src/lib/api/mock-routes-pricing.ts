import { QUOTE_PERMISSIONS } from "@/constants";
import { PRICING_MESSAGES as M, PRICING_ERRORS } from "@/constants/labels-pricing-settings";
import { PRICING_API as A, PRICING_SETTINGS_PERMISSIONS as P } from "@/constants/pricing-settings";
import { PLATE_CHANGE_ACTION } from "@/constants/statuses";

import { pricingPercent, settingNote } from "@/lib/validation/pricing";

import { plateCreateInput, plateUpdateInput } from "@/features/pricing-settings/schemas";

import { registerMockRoute } from "./mock-adapter";
import { mockPriceCheck } from "./mock-price-check";
import { pricingMock as db } from "./mock-pricing-store";
import { findMockProduct } from "./mock-product-store";
import { taxRateOn, vnDay, wf02Sku } from "./mock-quote-seed";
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
import { currentActor } from "./mock-routes-fulfillment-store";

import type { MockResponseShape } from "./mock-route-utils";
import type { PlateFee } from "@/features/pricing-settings/types";
import type { PermissionCode } from "@/lib/auth";
import type { AxiosRequestConfig } from "axios";

export async function pricingGuard(
  permission: PermissionCode,
  run: () => MockResponseShape | Promise<MockResponseShape>,
) {
  const actor = await currentActor();
  return actor.can(permission)
    ? run()
    : fail(403, "FORBIDDEN", "Bạn không có quyền thực hiện thao tác này.");
}
const history = (rows: unknown[], config: AxiosRequestConfig) => {
  const q = queryOf(config);
  return ok(pageOf(rows, Number(q.get("page") ?? 0), Number(q.get("size") ?? 10)));
};
const stamp = () => new Date().toISOString();
async function actorStamp() {
  const { useAuthStore } = await import("@/lib/auth/auth-store");
  const actor = await currentActor();
  return {
    changedAt: stamp(),
    changedById: actor.userId,
    changedByName: useAuthStore.getState().user?.fullName ?? "",
  };
}
async function logPlate(before: PlateFee | null, after: PlateFee | null, note: string) {
  const row = after ?? before;
  if (!row) return;
  db.plateChanges.unshift({
    id: crypto.randomUUID(),
    plateFeeDefaultId: row.id,
    action: !before
      ? PLATE_CHANGE_ACTION.CREATE
      : !after
        ? PLATE_CHANGE_ACTION.DELETE
        : PLATE_CHANGE_ACTION.UPDATE,
    productId: row.productId,
    colourCount: row.colourCount,
    amountBefore: before?.amount ?? null,
    amountAfter: after?.amount ?? null,
    taxRateBefore: before?.taxRatePercent ?? null,
    taxRateAfter: after?.taxRatePercent ?? null,
    note: note || null,
    ...(await actorStamp()),
  });
}
export function registerPricingMockRoutes() {
  registerMockRoute("GET", A.threshold, () => pricingGuard(P.read, () => ok(db.threshold)));
  registerMockRoute("GET", A.thresholdChanges, (c) =>
    pricingGuard(P.read, () => history(db.thresholdChanges, c)),
  );
  registerMockRoute("PUT", A.threshold, (c) =>
    pricingGuard(P.update, async () => {
      const b = bodyOf(c);
      if (b.version !== db.threshold.version) return optimisticLock();
      const percent = pricingPercent.safeParse(b.thresholdPercent);
      const note = settingNote.optional().safeParse(b.note);
      if (!percent.success || !note.success) return validationFailed("thresholdPercent", M.percent);
      if (percent.data === db.threshold.thresholdPercent) return ok(db.threshold);
      const actor = await actorStamp();
      db.thresholdChanges.unshift({
        id: crypto.randomUUID(),
        thresholdBefore: db.threshold.thresholdPercent,
        thresholdAfter: percent.data,
        note: note.data || null,
        ...actor,
      });
      db.threshold = {
        thresholdPercent: percent.data,
        version: db.threshold.version + 1,
        updatedAt: actor.changedAt,
        updatedByName: actor.changedByName,
      };
      return ok(db.threshold);
    }),
  );
  registerMockRoute("GET", A.plateFees, () => pricingGuard(P.read, () => ok(db.plates)));
  registerMockRoute("GET", A.plateChanges, (c) =>
    pricingGuard(P.read, () => history(db.plateChanges, c)),
  );
  registerMockRoute("GET", A.plateLookup, (c) =>
    pricingGuard(P.read, () => {
      const q = queryOf(c);
      const sku = q.get("sku") ?? "";
      const productId = wf02Sku(sku)?.productId ?? null;
      const colours = q.has("colours") ? Number(q.get("colours")) : null;
      const matches = db.plates.filter(
        (r) =>
          (r.productId === null || r.productId === productId) &&
          (r.colourCount === null || r.colourCount === colours),
      );
      matches.sort(
        (a, b) =>
          Number(b.productId !== null) * 2 +
          Number(b.colourCount !== null) -
          Number(a.productId !== null) * 2 -
          Number(a.colourCount !== null),
      );
      const row = matches[0];
      return ok({
        sku,
        productId,
        colourCount: colours,
        defaultId: row?.id ?? null,
        amount: row?.amount ?? null,
        taxRatePercent: row?.taxRatePercent ?? taxRateOn("STANDARD", vnDay()),
        taxRateFromDefault: row?.taxRatePercent != null,
      });
    }),
  );
  registerMockRoute("POST", A.plateFees, (c) =>
    pricingGuard(P.update, async () => {
      const input = plateCreateInput.safeParse({ note: "", ...bodyOf(c) });
      if (!input.success) return validationFailed("amount", M.money);
      const b = input.data;
      if (db.plates.some((r) => r.productId === b.productId && r.colourCount === b.colourCount))
        return fail(409, "PLATE_FEE_DEFAULT_DUPLICATE", PRICING_ERRORS.PLATE_FEE_DEFAULT_DUPLICATE);
      const product = b.productId ? await findMockProduct(b.productId) : null;
      if (b.productId && !product) return fail(404, "PRODUCT_NOT_FOUND", "Không tìm thấy sản phẩm");
      const actor = await actorStamp();
      const { note, ...values } = b;
      const row: PlateFee = {
        ...values,
        id: crypto.randomUUID(),
        productCode: null,
        productName: product?.name ?? null,
        version: 0,
        updatedAt: actor.changedAt,
        updatedByName: actor.changedByName,
      };
      db.plates.push(row);
      await logPlate(null, row, note);
      return ok(row);
    }),
  );
  registerMockRoute("PUT", `${A.plateFees}/:id`, (c) =>
    pricingGuard(P.update, async () => {
      const row = db.plates.find((r) => r.id === pathParams(c).id);
      if (!row) return fail(404, "PLATE_FEE_DEFAULT_NOT_FOUND", M.missing);
      const input = plateUpdateInput.safeParse({ note: "", ...bodyOf(c) });
      if (!input.success) return validationFailed("amount", M.money);
      const b = input.data;
      if (b.version !== row.version) return optimisticLock();
      if (b.amount === row.amount && b.taxRatePercent === row.taxRatePercent) return ok(row);
      const before = { ...row };
      const { note, ...values } = b;
      const actor = await actorStamp();
      Object.assign(row, values, {
        version: row.version + 1,
        updatedAt: actor.changedAt,
        updatedByName: actor.changedByName,
      });
      await logPlate(before, row, note);
      return ok(row);
    }),
  );
  registerMockRoute("DELETE", `${A.plateFees}/:id`, (c) =>
    pricingGuard(P.update, async () => {
      const row = db.plates.find((r) => r.id === pathParams(c).id);
      if (!row) return fail(404, "PLATE_FEE_DEFAULT_NOT_FOUND", M.missing);
      if (Number(queryOf(c).get("version")) !== row.version) return optimisticLock();
      db.plates = db.plates.filter((r) => r !== row);
      await logPlate(row, null, queryOf(c).get("note") ?? "");
      return ok(null);
    }),
  );
  registerMockRoute("POST", A.priceCheck, (c) =>
    pricingGuard(QUOTE_PERMISSIONS.read, () => mockPriceCheck(bodyOf(c))),
  );
}
