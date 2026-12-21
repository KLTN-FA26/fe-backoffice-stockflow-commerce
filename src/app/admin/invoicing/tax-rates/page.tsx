import { TaxRatePeriodList } from "@/features/tax-rate";

/** Thuế suất GTGT theo kỳ (chủ dự án 21/12/2026) — quyền `sales-tax-rate-periods:READ` do màn kiểm. */
export default function Page() {
  return <TaxRatePeriodList />;
}
