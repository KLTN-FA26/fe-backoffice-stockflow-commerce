import { ADMIN_ROUTES } from "@/constants";
import { FREIGHT_PNL_LABELS } from "@/constants/labels-freight-pnl";
import { RouteNotFound } from "@/components/backoffice/RouteStates";

export default function NotFound() {
  return (
    <RouteNotFound
      title={FREIGHT_PNL_LABELS.notFoundTitle}
      description={FREIGHT_PNL_LABELS.notFoundDescription}
      href={ADMIN_ROUTES.reports.freightPnl}
    />
  );
}
