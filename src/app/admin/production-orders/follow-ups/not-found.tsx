import { ADMIN_ROUTES } from "@/constants";
import { FOLLOW_UPS_LABELS } from "@/constants/labels-assistant-lists";
import { RouteNotFound } from "@/components/backoffice/RouteStates";

const C = FOLLOW_UPS_LABELS.errorCopy;

export default function NotFound() {
  return (
    <RouteNotFound
      title={C.notFoundTitle}
      description={C.notFoundDescription}
      href={ADMIN_ROUTES.productionOrders.list}
    />
  );
}
