import { ADMIN_ROUTES } from "@/constants";
import { ORDER_PROGRESS_LABELS } from "@/constants/labels-order-progress";
import { RouteNotFound } from "@/components/backoffice/RouteStates";

export default function NotFound() {
  return (
    <RouteNotFound
      title={ORDER_PROGRESS_LABELS.notFound.title}
      description={ORDER_PROGRESS_LABELS.notFound.description}
      href={ADMIN_ROUTES.orderProgress}
    />
  );
}
