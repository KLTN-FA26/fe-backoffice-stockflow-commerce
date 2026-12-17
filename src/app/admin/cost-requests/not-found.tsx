import { ADMIN_ROUTES } from "@/constants";
import { COST_REQUEST_LABELS } from "@/constants/labels-cost-request";
import { RouteNotFound } from "@/components/backoffice/RouteStates";

export default function NotFound() {
  return (
    <RouteNotFound
      title={COST_REQUEST_LABELS.notFoundTitle}
      description={COST_REQUEST_LABELS.notFoundDescription}
      href={ADMIN_ROUTES.costRequests.list}
    />
  );
}
