import { ADMIN_ROUTES, PRINT_METHOD_LABELS } from "@/constants";
import { RouteNotFound } from "@/components/backoffice/RouteStates";

export default function NotFound() {
  return (
    <RouteNotFound
      title={PRINT_METHOD_LABELS.notFoundTitle}
      description={PRINT_METHOD_LABELS.notFoundDescription}
      href={ADMIN_ROUTES.printMethods.list}
      actionLabel={PRINT_METHOD_LABELS.backToList}
    />
  );
}
