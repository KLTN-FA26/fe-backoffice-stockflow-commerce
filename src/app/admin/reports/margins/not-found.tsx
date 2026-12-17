import { MARGIN_REPORT_LABELS, MARGIN_REPORT_ROUTE } from "@/features/margin-report";
import { RouteNotFound } from "@/components/backoffice/RouteStates";

export default function NotFound() {
  return (
    <RouteNotFound
      title={MARGIN_REPORT_LABELS.notFoundTitle}
      description={MARGIN_REPORT_LABELS.notFoundDescription}
      href={MARGIN_REPORT_ROUTE}
    />
  );
}
