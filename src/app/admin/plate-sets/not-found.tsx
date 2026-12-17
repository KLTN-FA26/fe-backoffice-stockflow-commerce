import { PLATE_SET_LABELS } from "@/constants/labels-plate-set";
import { ADMIN_ROUTES } from "@/constants";

import { RouteNotFound } from "@/components/backoffice/RouteStates";

export default function NotFound() {
  return (
    <RouteNotFound
      title={PLATE_SET_LABELS.notFoundTitle}
      description={PLATE_SET_LABELS.notFoundDescription}
      href={ADMIN_ROUTES.plateSets.list}
    />
  );
}
