import { ADMIN_ROUTES } from "@/constants";
import { FREIGHT_OVERRUN_LABELS } from "@/constants/labels-freight";

import { RouteNotFound } from "@/components/backoffice/RouteStates";

export default function NotFound() {
  return (
    <RouteNotFound
      title={FREIGHT_OVERRUN_LABELS.notFoundTitle}
      description={FREIGHT_OVERRUN_LABELS.notFoundDescription}
      href={ADMIN_ROUTES.freightOverruns.list}
    />
  );
}
