import { ADMIN_ROUTES } from "@/constants";
import { PAYMENT_SCHEDULE_QUEUE_LABELS } from "@/features/payment-schedule";
import { RouteNotFound } from "@/components/backoffice/RouteStates";

export default function NotFound() {
  return (
    <RouteNotFound
      title={PAYMENT_SCHEDULE_QUEUE_LABELS.copy.notFoundTitle}
      description={PAYMENT_SCHEDULE_QUEUE_LABELS.copy.notFoundDescription}
      href={ADMIN_ROUTES.paymentSchedules}
    />
  );
}
