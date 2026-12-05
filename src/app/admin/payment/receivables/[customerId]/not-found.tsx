import { PAYMENT_ROUTES } from "@/constants/payment";
import { FINANCE_REPORT_LABELS } from "@/constants/labels-finance-report";
import { RouteNotFound } from "@/components/backoffice/RouteStates";

export default function NotFound() {
  return (
    <RouteNotFound
      title={FINANCE_REPORT_LABELS.customer.notFoundTitle}
      description={FINANCE_REPORT_LABELS.customer.notFoundDescription}
      href={PAYMENT_ROUTES.receivables}
    />
  );
}
