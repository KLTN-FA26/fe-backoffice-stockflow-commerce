/**
 * Mock routes — thuế suất GTGT theo kỳ (BE `TaxRatePeriodController`, chủ dự án 21/12/2026). Chỉ dùng khi USE_MOCK=true.
 *
 * Dữ liệu như seed BE: nhóm thuế STANDARD 10%, REDUCED 5%, EXEMPT 0% (`ordering.tax_rate`) và kỳ 8% của NĐ 174/2025
 * (V20261201000200, 01/07/2025 – 31/12/2026). Luật như BE: kỳ mới / sửa bắt đầu sau hôm nay, đến ngày không trước từ ngày,
 * 0 ≤ thuế suất < 100, không trùng ngày với kỳ khác cùng nhóm; kỳ đã bắt đầu không sửa / xoá.
 */

import { todayIso } from "@/lib/date-range";

import { registerMockRoute } from "./mock-adapter";
import { bodyOf, fail, noContent, ok, pathParams } from "./mock-route-utils";
import { can } from "./mock-routes-payment";

import type { PermissionCode } from "@/lib/auth/me-permissions";

interface MockPeriod {
  id: string;
  taxClass: string;
  rate: number;
  validFrom: string;
  validTo: string;
  note: string | null;
}

const CLASSES = [
  { taxClass: "EXEMPT", rate: 0 },
  { taxClass: "REDUCED", rate: 5 },
  { taxClass: "STANDARD", rate: 10 },
];

let periods: MockPeriod[] = [
  {
    id: "0193f000-0000-7000-8000-000000000174",
    taxClass: "STANDARD",
    rate: 8,
    validFrom: "2025-07-01",
    validTo: "2026-12-31",
    note: "Nghị định 174/2025/NĐ-CP: VAT reduced from 10% to 8%, 01/07/2025 - 31/12/2026",
  },
];

const P = (action: string) => `sales-tax-rate-periods:${action}` as PermissionCode;
const forbidden = () => fail(403, "FORBIDDEN", "Forbidden");
const notFound = () => fail(404, "TAX_RATE_PERIOD_NOT_FOUND", "VAT rate period not found");
const started = () =>
  fail(
    409,
    "TAX_RATE_PERIOD_STARTED",
    "This VAT rate period has started and can no longer be changed",
  );

const stateOf = (p: MockPeriod, today: string) =>
  p.validTo < today ? "PAST" : p.validFrom <= today ? "CURRENT" : "UPCOMING";
const view = (p: MockPeriod) => ({ ...p, state: stateOf(p, todayIso()) });

/** Kiểm như `TaxRatePeriod.draw` + `requireNoOverlap`; trả lỗi hoặc kỳ đã dựng. */
function draw(id: string, raw: Record<string, unknown>) {
  const today = todayIso();
  const taxClass = String(raw.taxClass ?? "");
  const rate = Number(raw.rate);
  const validFrom = String(raw.validFrom ?? "");
  const validTo = String(raw.validTo ?? "");
  const errors: { field: string; message: string }[] = [];
  if (!CLASSES.some((c) => c.taxClass === taxClass))
    errors.push({ field: "taxClass", message: "Unknown tax class" });
  if (!Number.isFinite(rate) || rate < 0 || rate >= 100)
    errors.push({ field: "rate", message: "A rate from 0 to under 100" });
  if (!validFrom || validFrom <= today)
    errors.push({ field: "validFrom", message: "A period starts after today" });
  if (!validTo || validTo < validFrom)
    errors.push({ field: "validTo", message: "The last day is not before the first" });
  if (errors.length)
    return fail(400, "TAX_RATE_PERIOD_INVALID", "The VAT rate period is not valid", errors);
  const note = typeof raw.note === "string" && raw.note.trim() ? raw.note.trim() : null;
  const period: MockPeriod = { id, taxClass, rate, validFrom, validTo, note };
  const clash = periods.find(
    (o) =>
      o.id !== id && o.taxClass === taxClass && o.validFrom <= validTo && validFrom <= o.validTo,
  );
  if (clash)
    return fail(
      409,
      "TAX_RATE_PERIOD_OVERLAP",
      "Another VAT rate period of this class covers some of these days",
      [],
      {
        otherPeriodId: clash.id,
      },
    );
  return period;
}

const sorted = () =>
  [...periods].sort(
    (a, b) => a.taxClass.localeCompare(b.taxClass) || a.validFrom.localeCompare(b.validFrom),
  );

export function registerTaxRateMockRoutes(): void {
  registerMockRoute("GET", "/tax-rate-periods", async () =>
    (await can(P("READ"))) ? ok({ classes: CLASSES, periods: sorted().map(view) }) : forbidden(),
  );
  registerMockRoute("POST", "/tax-rate-periods", async (config) => {
    if (!(await can(P("CREATE")))) return forbidden();
    const result = draw(crypto.randomUUID(), bodyOf(config));
    if (!("taxClass" in result)) return result;
    periods = [...periods, result];
    return ok(view(result), 201);
  });
  registerMockRoute("PUT", "/tax-rate-periods/:id", async (config) => {
    if (!(await can(P("UPDATE")))) return forbidden();
    const id = pathParams(config).id ?? "";
    const current = periods.find((p) => p.id === id);
    if (!current) return notFound();
    if (current.validFrom <= todayIso()) return started();
    const result = draw(id, bodyOf(config));
    if (!("taxClass" in result)) return result;
    periods = periods.map((p) => (p.id === id ? result : p));
    return ok(view(result));
  });
  registerMockRoute("DELETE", "/tax-rate-periods/:id", async (config) => {
    if (!(await can(P("DELETE")))) return forbidden();
    const id = pathParams(config).id ?? "";
    const current = periods.find((p) => p.id === id);
    if (!current) return notFound();
    if (current.validFrom <= todayIso()) return started();
    periods = periods.filter((p) => p.id !== id);
    return noContent();
  });
}
