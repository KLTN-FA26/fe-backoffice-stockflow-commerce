import { COST_SHEET_LABELS } from "@/constants/labels-cost-sheet";
import { COST_ROUTES } from "@/features/cost-sheet";
import { RouteNotFound } from "@/components/backoffice/RouteStates";

export default function NotFound() {
  return (
    <RouteNotFound
      title={COST_SHEET_LABELS.notFoundTitle}
      description={COST_SHEET_LABELS.notFoundDescription}
      href={COST_ROUTES.sheets}
    />
  );
}
