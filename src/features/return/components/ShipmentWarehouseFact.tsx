import { cn } from "cn";

import { RETURN_RECEIPT_LABELS } from "@/constants/labels-return";
import { FormField } from "@/components/shared/FormField";
import { FORM_INPUT_CLASS } from "@/components/shared/form-control-classes";
import { Input } from "@/components/ui/input";

const L = RETURN_RECEIPT_LABELS.createDialog;

const TEXT = {
  SHIPMENT: {
    label: L.shipmentWarehouse,
    pending: L.shipmentWarehousePending,
    unnamed: L.shipmentWarehouseUnnamed,
  },
  RMA: { label: L.warehouse, pending: L.rmaWarehousePending, unnamed: L.rmaWarehouseUnnamed },
} as const;

/**
 * Kho nhận của phiếu nhập hàng hoàn, tự điền theo nguồn — không cho chọn kho khác: hàng về đúng kho đã xuất (BR-SEC-002).
 * Lô giao hoàn về (RTO, chốt 03/12/2026): kho đã xuất lô đó (BE lấy kho từ lô). Yêu cầu trả hàng (RMA): kho đã xuất đơn
 * của yêu cầu (BE lấy kho của đơn, nêu ở `warehouseId` của yêu cầu). Chưa chọn nguồn → nhắc chọn; không đọc được tên kho
 * (thiếu quyền đọc danh mục kho) → nhãn chung, không bao giờ hiện id kho (backoffice-erp-ui 17b).
 */
export function ShipmentWarehouseFact({
  source = "SHIPMENT",
  picked,
  name,
}: {
  /** Nguồn của phiếu: lô giao hoàn về hay yêu cầu trả hàng. */
  source?: keyof typeof TEXT;
  /** Đã chọn nguồn (lô giao / yêu cầu). */
  picked: boolean;
  /** Tên kho, nếu đọc được. */
  name: string | undefined;
}) {
  const text = TEXT[source];
  const value = !picked ? text.pending : (name ?? text.unnamed);
  return (
    <FormField id="rr-warehouse" label={text.label}>
      <Input
        id="rr-warehouse"
        value={value}
        readOnly
        aria-readonly="true"
        className={cn(FORM_INPUT_CLASS, "bg-bg-muted", !picked && "text-ink-tertiary")}
      />
    </FormField>
  );
}
