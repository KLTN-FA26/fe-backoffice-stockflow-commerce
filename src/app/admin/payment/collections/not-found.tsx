import { PAYMENT_ROUTES } from "@/constants/payment";
import { COLLECTIONS_LABELS } from "@/constants/labels-assistant-lists";
import { RouteNotFound } from "@/components/backoffice/RouteStates";

const C = COLLECTIONS_LABELS.errorCopy;

export default function NotFound() {
  return (
    <RouteNotFound
      title={C.notFoundTitle}
      description={C.notFoundDescription}
      href={PAYMENT_ROUTES.installments.list}
    />
  );
}
