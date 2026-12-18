import { ADMIN_ROUTES } from "@/constants";
import { COSTING_LABELS } from "@/constants/labels-cost-pricing";
import { RouteNotFound } from "@/components/backoffice/RouteStates";

export default function NotFound() {
  return (
    <RouteNotFound
      title={COSTING_LABELS.notFoundTitle}
      description={COSTING_LABELS.notFoundDescription}
      href={ADMIN_ROUTES.costSheets.list}
    />
  );
}
