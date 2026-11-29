import { ADMIN_ROUTES } from "@/constants";
import { STOCK_SUMMARY_LABELS } from "@/features/stock-summary";
import { RouteNotFound } from "@/components/backoffice/RouteStates";

export default function NotFound() {
  return (
    <RouteNotFound
      title={STOCK_SUMMARY_LABELS.notFoundTitle}
      description={STOCK_SUMMARY_LABELS.notFoundDescription}
      href={ADMIN_ROUTES.reports.stockSummary}
    />
  );
}
