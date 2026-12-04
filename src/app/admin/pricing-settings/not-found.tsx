import { ADMIN_ROUTES } from "@/constants";
import { PRICING_LABELS as L } from "@/constants/labels-pricing-settings";

import { RouteNotFound } from "@/components/backoffice/RouteStates";

export default function NotFound() {
  return (
    <RouteNotFound title={L.title} description={L.empty} href={ADMIN_ROUTES.pricingSettings} />
  );
}
