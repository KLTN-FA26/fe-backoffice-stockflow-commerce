import { ADMIN_ROUTES } from "@/constants";
import { COST_SHEET_LABELS } from "@/constants/labels-cost-sheet";
import { RouteNotFound } from "@/components/backoffice/RouteStates";

export default function NotFound() {
  return (
    <RouteNotFound
      title={COST_SHEET_LABELS.notFoundTitle}
      description={COST_SHEET_LABELS.notFoundDescription}
      href={ADMIN_ROUTES.costSheets.list}
    />
  );
}
