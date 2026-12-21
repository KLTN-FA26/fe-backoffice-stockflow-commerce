import { ADMIN_ROUTES } from "@/constants";
import { MARGIN_REPORT_LABELS } from "@/constants/labels-margin-report";
import { RouteNotFound } from "@/components/backoffice/RouteStates";

export default function NotFound() {
  return (
    <RouteNotFound
      title={MARGIN_REPORT_LABELS.notFoundTitle}
      description={MARGIN_REPORT_LABELS.notFoundDescription}
      href={ADMIN_ROUTES.reports.margins}
    />
  );
}
