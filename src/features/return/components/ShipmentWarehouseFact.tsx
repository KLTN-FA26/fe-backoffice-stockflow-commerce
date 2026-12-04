import { RETURN_RECEIPT_LABELS } from "@/constants/labels-return";
import { FormField } from "@/components/shared/FormField";
import { Input } from "@/components/ui/input";

const L = RETURN_RECEIPT_LABELS.createDialog;

/**
 * Kho nhận của phiếu nhập lô giao hoàn về (RTO, chốt 03/12/2026): hàng về đúng kho đã xuất lô giao (BR-SEC-002, BE lấy
 * kho từ lô) — hệ thống tự điền theo lô đã chọn, không cho chọn kho khác. Chưa chọn lô → nhắc chọn lô; không đọc được tên
 * kho (thiếu quyền đọc danh mục kho) → nhãn chung, không bao giờ hiện id kho (backoffice-erp-ui 17b).
 */
export function ShipmentWarehouseFact({
  picked,
  name,
}: {
  /** Đã chọn lô giao. */
  picked: boolean;
  /** Tên kho đã xuất lô giao, nếu đọc được. */
  name: string | undefined;
}) {
  const value = !picked ? L.shipmentWarehousePending : (name ?? L.shipmentWarehouseUnnamed);
  return (
    <FormField id="rr-warehouse" label={L.shipmentWarehouse}>
      <Input
        id="rr-warehouse"
        value={value}
        readOnly
        aria-readonly="true"
        className={picked ? "bg-bg-muted" : "bg-bg-muted text-ink-tertiary"}
      />
    </FormField>
  );
}
