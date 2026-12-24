/**
 * Mock `PlatePriceController` (contract 23/12 §3.1): the list, one price created / changed / removed under its version, and
 * the history. A saved price fills in the plate sets that waited for one (`applyMockPlatePrice`), as the BE does.
 */

import { PLATE_PRICE_PERMISSIONS as P } from "@/constants";
import { PLATE_PRICE_API as A } from "@/constants/plate-price";

import { registerMockRoute } from "./mock-adapter";
import { permissionGuard as guard } from "./mock-permission-guard";
import {
  applyMockPlatePrice,
  logPlatePrice,
  methodName,
  platePriceMock as db,
  platePriceView,
  typeName,
} from "./mock-plate-price-store";
import { bodyOf, fail, ok, optimisticLock, pageOf, pathParams, queryOf } from "./mock-route-utils";

import type { MockPlatePrice } from "./mock-plate-price-store";

const invalid = (field: string, message: string) =>
  fail(400, "PLATE_PRICE_INVALID", message, [{ field, message, code: "Positive" }]);

async function actorName() {
  const { useAuthStore } = await import("@/lib/auth/auth-store");
  return useAuthStore.getState().user?.fullName ?? null;
}

async function save(body: Record<string, unknown>) {
  const methodCode = String(body.methodCode ?? "");
  const productTypeId = typeof body.productTypeId === "string" ? body.productTypeId : null;
  const unitPrice = Number(body.unitPrice);
  const note = typeof body.note === "string" && body.note.trim() ? body.note.trim() : null;
  if (!Number.isInteger(unitPrice) || unitPrice <= 0)
    return invalid("unitPrice", "Đơn giá là số đồng lớn hơn 0");
  if (methodName(methodCode) === null)
    return fail(404, "PRINT_METHOD_NOT_FOUND", "Không tìm thấy cách in");
  if (productTypeId !== null && typeName(productTypeId) === null)
    return fail(404, "PRINT_PRODUCT_TYPE_NOT_FOUND", "Không tìm thấy loại sản phẩm in");
  const existing = db.prices.find(
    (price) => price.methodCode === methodCode && price.productTypeId === productTypeId,
  );
  if ((existing?.version ?? null) !== (body.version ?? null)) return optimisticLock();
  if (existing?.unitPrice === unitPrice) return ok(platePriceView());
  const saved: MockPlatePrice = {
    id: existing?.id ?? crypto.randomUUID(),
    methodCode,
    productTypeId,
    unitPrice,
    version: existing ? existing.version + 1 : 0,
    updatedAt: new Date().toISOString(),
    updatedByName: await actorName(),
  };
  db.prices = existing
    ? db.prices.map((price) => (price === existing ? saved : price))
    : [...db.prices, saved];
  logPlatePrice(saved, existing ? "UPDATE" : "CREATE", {
    unitPriceBefore: existing?.unitPrice,
    unitPriceAfter: unitPrice,
    note,
  });
  applyMockPlatePrice(methodCode);
  return ok(platePriceView());
}

async function remove(id: string | undefined, version: string | null) {
  const price = db.prices.find((item) => item.id === id);
  if (!price) return fail(404, "PLATE_PRICE_NOT_FOUND", "Không tìm thấy giá khuôn");
  if (Number(version) !== price.version) return optimisticLock();
  db.prices = db.prices.filter((item) => item !== price);
  logPlatePrice({ ...price, updatedByName: await actorName() }, "DELETE", {
    unitPriceBefore: price.unitPrice,
  });
  return ok(platePriceView());
}

export function registerPlatePriceMockRoutes(): void {
  registerMockRoute("GET", A.list, () => guard(P.read, () => ok(platePriceView())));
  registerMockRoute("GET", A.changes, (config) =>
    guard(P.read, () => {
      const q = queryOf(config);
      return ok(pageOf(db.changes, Number(q.get("page") ?? 0), Number(q.get("size") ?? 20)));
    }),
  );
  registerMockRoute("PUT", A.list, (config) => guard(P.update, () => save(bodyOf(config))));
  registerMockRoute("DELETE", A.one(":id"), (config) =>
    guard(P.update, () => remove(pathParams(config).id, queryOf(config).get("version"))),
  );
}
