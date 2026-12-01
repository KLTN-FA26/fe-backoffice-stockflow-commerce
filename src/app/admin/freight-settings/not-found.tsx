import { ADMIN_ROUTES } from "@/constants";
import { FREIGHT_SETTINGS_LABELS } from "@/constants/labels-freight";

import { RouteNotFound } from "@/components/backoffice/RouteStates";

export default function NotFound() {
  return (
    <RouteNotFound
      title={FREIGHT_SETTINGS_LABELS.notFoundTitle}
      description={FREIGHT_SETTINGS_LABELS.notFoundDescription}
      href={ADMIN_ROUTES.freightSettings}
    />
  );
}
