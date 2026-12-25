/** Feature public API. Sales figures (SCRUM-345): the pieces the Sales Manager's home puts together. */
export { RebuildAction } from "./components/RebuildAction";
export { SalesDailyWidget } from "./components/SalesWidgets";
export { useSalesSummary } from "./queries";
export { revenueChange } from "./selectors";
/** Màn tài chính (duyệt 05/12/2026) — `reporting-finance`. */
export { ContractPaymentsView } from "./components/finance/ContractPaymentsView";
export { CustomerDebtView } from "./components/finance/CustomerDebtView";
export { FinanceHomeBlocks } from "./components/finance/FinanceHomeBlocks";
export { FinanceOverviewView } from "./components/finance/FinanceOverviewView";
export { InstallmentDrillList } from "./components/finance/InstallmentDrillList";
export { VehicleCostDrillList } from "./components/finance/VehicleCostDrillList";
/** Phần dùng chung của các màn tài chính (kỳ trên URL, ô số tiền bấm được, số tiền đầy đủ, báo lỗi tải) — Sổ dòng tiền dùng lại. */
export { LoadFailed } from "./components/finance/FinanceCard";
export { FullMoney, MONO } from "./components/finance/finance-shared";
export { PeriodFilter, periodErrorText } from "./components/finance/PeriodFilter";
export { useFinancePeriod } from "./components/finance/useFinancePeriod";
export { useFinanceOverview } from "./finance-queries";
export { installmentsHref, salesReportHref } from "./finance-selectors";
export type { FinancePeriodState } from "./components/finance/useFinancePeriod";
