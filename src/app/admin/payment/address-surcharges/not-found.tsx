import { PAYMENT_ROUTES } from "@/constants/payment";
import { RouteNotFound } from "@/components/backoffice/RouteStates";

export default function NotFound() {
  return (
    <RouteNotFound
      title="Không tìm thấy trang"
      description="Trang phụ phí đổi địa chỉ chờ nhập không tồn tại."
      href={PAYMENT_ROUTES.addressSurcharges}
    />
  );
}
