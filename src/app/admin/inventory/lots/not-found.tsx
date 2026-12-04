import { ADMIN_ROUTES } from "@/constants";
import { LOT_TRACE_LABELS } from "@/features/lot-trace";
import { RouteNotFound } from "@/components/backoffice/RouteStates";

export default function NotFound() {
  return (
    <RouteNotFound
      title={LOT_TRACE_LABELS.notFoundTitle}
      description={LOT_TRACE_LABELS.notFoundDescription}
      href={ADMIN_ROUTES.lots.list}
    />
  );
}
