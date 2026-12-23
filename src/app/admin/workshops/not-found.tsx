import { ADMIN_ROUTES, WORKSHOP_LABELS } from "@/constants";
import { RouteNotFound } from "@/components/backoffice/RouteStates";

const C = WORKSHOP_LABELS.errorCopy;

export default function NotFound() {
  return (
    <RouteNotFound
      title={C.notFoundTitle}
      description={C.notFoundDescription}
      href={ADMIN_ROUTES.workshops}
    />
  );
}
