import { COST_REQUEST_LABELS } from "@/constants/labels-cost-request";
import { COST_ROUTES } from "@/features/cost-sheet";
import { RouteNotFound } from "@/components/backoffice/RouteStates";

export default function NotFound() {
  return (
    <RouteNotFound
      title={COST_REQUEST_LABELS.notFoundTitle}
      description={COST_REQUEST_LABELS.notFoundDescription}
      href={COST_ROUTES.requests}
    />
  );
}
