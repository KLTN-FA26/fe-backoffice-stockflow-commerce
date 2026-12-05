import { ADMIN_ROUTES } from "@/constants";
import { FINANCE_REPORT_LABELS } from "@/constants/labels-finance-report";
import { RouteNotFound } from "@/components/backoffice/RouteStates";

export default function NotFound() {
  return (
    <RouteNotFound
      title={FINANCE_REPORT_LABELS.installments.notFoundTitle}
      description={FINANCE_REPORT_LABELS.installments.notFoundDescription}
      href={ADMIN_ROUTES.reports.finance}
    />
  );
}
