"use client";

import { RETURN_RECEIPT_LABELS } from "@/constants/labels-return";
import { WAREHOUSE_LOCATION_PERMISSIONS } from "@/constants/permissions";
import { useCan } from "@/lib/auth/components/Can";
import { useWarehouseAreas } from "@/lib/references/warehouse-layout";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shared/combobox-select";

import { useQuarantineReturnCarton } from "../mutations";

import type { ReturnReceiptCarton } from "../types";

const D = RETURN_RECEIPT_LABELS.detail;
/** Mã các khu cách ly dùng được của kho (lấy từ sơ đồ kho, cùng query với màn lập phiếu). */
export function useQuarantineAreaCodes(warehouseId: string, enabled: boolean): string[] {
  const areas = useWarehouseAreas(
    warehouseId,
    useCan(WAREHOUSE_LOCATION_PERMISSIONS.read) && enabled,
  );
  return (areas.data ?? [])
    .filter((area) => area.type === "QUARANTINE")
    .map((area) => area.locationCode);
}

/** Giá trị của lựa chọn "về khu xuất" trong ô chọn (khu cách ly dùng mã khu). */
const TO_DISPATCH = "__dispatch__";

/**
 * Ô "Nhập vào" của một thùng trên phiếu nhập lô giao hoàn về khu xuất (WF-05, chốt 03/12/2026): thùng nguyên về khu xuất
 * ban đầu chờ giao lại; thùng hư kho chọn đưa vào một khu cách ly của kho. Phiếu nháp + có quyền sửa → ô chọn (BE `PUT
 * …/cartons/{lpn}/quarantine`); còn lại chỉ hiện nơi nhập. Thùng đã mở không nhập tồn → không có ô chọn. UI-only — Backend
 * phải re-check (khu phải là khu cách ly đang dùng của kho phiếu).
 */
export function CartonDestinationCell({
  receiptId,
  carton,
  quarantineAreas,
  editable,
}: {
  receiptId: string;
  carton: ReturnReceiptCarton;
  quarantineAreas: readonly string[];
  editable: boolean;
}) {
  const choose = useQuarantineReturnCarton();
  const code = carton.quarantineLocationCode ?? null;
  const text = code ? D.toQuarantine(code) : D.toDispatch;
  if (!editable || carton.opened)
    return <span className={code ? "text-warning-ink" : ""}>{text}</span>;
  return (
    <Select
      value={code ?? TO_DISPATCH}
      onValueChange={(next) =>
        choose.mutate({
          id: receiptId,
          lpn: carton.lpn,
          quarantineLocationCode: next === TO_DISPATCH ? null : next,
        })
      }
      disabled={choose.isPending}
    >
      <SelectTrigger
        aria-label={D.destinationAria(carton.lpn)}
        className="border-border-default bg-bg-surface text-ink-primary h-8 w-full min-w-44 text-[0.8125rem]"
      >
        <SelectValue placeholder={D.toDispatch} />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={TO_DISPATCH}>{D.toDispatch}</SelectItem>
        {quarantineAreas.map((area) => (
          <SelectItem key={area} value={area}>
            {D.toQuarantine(area)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
