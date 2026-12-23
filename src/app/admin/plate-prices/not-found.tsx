import { ADMIN_ROUTES } from "@/constants";
import { PLATE_PRICE_LABELS as L } from "@/constants/labels-plate-price";

import { RouteNotFound } from "@/components/backoffice/RouteStates";

export default function NotFound() {
  return <RouteNotFound title={L.title} description={L.empty} href={ADMIN_ROUTES.platePrices} />;
}
