import { PAYMENT_ROUTES } from "@/constants/payment";
import { RouteNotFound } from "@/components/backoffice/RouteStates";

export default function NotFound() {
  return (
    <RouteNotFound
      title="Không tìm thấy trang"
      description="Trang phí giao lại phải hoàn không tồn tại."
      href={PAYMENT_ROUTES.redeliveryRefunds}
    />
  );
}
