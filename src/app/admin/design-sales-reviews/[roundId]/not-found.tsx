import { ADMIN_ROUTES, DESIGN_SALES_REVIEW_LABELS } from "@/constants";
import { RouteNotFound } from "@/components/backoffice/RouteStates";

export default function NotFound() {
  return (
    <RouteNotFound
      title={DESIGN_SALES_REVIEW_LABELS.notFoundTitle}
      description={DESIGN_SALES_REVIEW_LABELS.notFoundDescription}
      href={ADMIN_ROUTES.designSalesReviews.list}
      actionLabel={DESIGN_SALES_REVIEW_LABELS.backToList}
    />
  );
}
