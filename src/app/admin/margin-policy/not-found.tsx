import { ADMIN_ROUTES } from "@/constants";
import { MARGIN_POLICY_LABELS as L } from "@/constants/labels-margin-policy";

import { RouteNotFound } from "@/components/backoffice/RouteStates";

export default function NotFound() {
  return <RouteNotFound title={L.title} description={L.empty} href={ADMIN_ROUTES.marginPolicy} />;
}
