import type { z } from "zod";

import type {
  contractPaymentRowDto,
  contractPaymentsDto,
  customerReceiptDto,
  customerReceivableDto,
  financeInstallmentRowDto,
  financeInstallmentsDto,
  financeOverviewDto,
  vehicleCostRowDto,
  vehicleCostsDto,
} from "./finance-schemas";
import type {
  orderStatusCountDto,
  rebuildResultDto,
  salesDailyDto,
  salesSummaryDto,
  topProductDto,
} from "./schemas";
import type {
  urgentBankTransactionDto,
  urgentCreditRequestDto,
  urgentEInvoiceDto,
  urgentScheduleDto,
} from "./urgent-schemas";

export type SalesDaily = z.infer<typeof salesDailyDto>;
export type TopProduct = z.infer<typeof topProductDto>;
export type OrderStatusCount = z.infer<typeof orderStatusCountDto>;
export type SalesSummary = z.infer<typeof salesSummaryDto>;
export type RebuildResult = z.infer<typeof rebuildResultDto>;

export type { DateRange } from "@/lib/date-range";

export type FinanceOverview = z.infer<typeof financeOverviewDto>;
export type FinanceInstallmentRow = z.infer<typeof financeInstallmentRowDto>;
export type FinanceInstallmentsPage = z.infer<typeof financeInstallmentsDto>;
export type VehicleCostRow = z.infer<typeof vehicleCostRowDto>;
export type VehicleCostsPage = z.infer<typeof vehicleCostsDto>;
export type ContractPaymentRow = z.infer<typeof contractPaymentRowDto>;
export type ContractPaymentsPage = z.infer<typeof contractPaymentsDto>;
export type CustomerReceivable = z.infer<typeof customerReceivableDto>;
export type UrgentBankTransaction = z.infer<typeof urgentBankTransactionDto>;
export type UrgentEInvoice = z.infer<typeof urgentEInvoiceDto>;
export type UrgentSchedule = z.infer<typeof urgentScheduleDto>;
export type UrgentCreditRequest = z.infer<typeof urgentCreditRequestDto>;
export type CustomerReceipt = z.infer<typeof customerReceiptDto>;
