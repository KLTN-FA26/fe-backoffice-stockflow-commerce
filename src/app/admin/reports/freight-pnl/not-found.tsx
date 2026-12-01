import { ADMIN_ROUTES } from "@/constants";
import { FREIGHT_REPORT_LABELS } from "@/constants/labels-freight";

import { RouteNotFound } from "@/components/backoffice/RouteStates";

export default function NotFound() {
  return (
    <RouteNotFound
      title={FREIGHT_REPORT_LABELS.notFoundTitle}
      description={FREIGHT_REPORT_LABELS.notFoundDescription}
      href={ADMIN_ROUTES.reports.freightPnl}
    />
  );
}
