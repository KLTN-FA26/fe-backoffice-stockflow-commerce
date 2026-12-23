"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";

import { ADMIN_ROUTES, ORDER_SHIPPING_WAREHOUSE_LABELS, WORKSHOP_PERMISSIONS } from "@/constants";
import { WORKSHOP_CHOICE_LABELS } from "@/constants/labels-workshop";
import { useCan } from "@/lib/auth";
import { Notice } from "@/components/shared/Notice";

import { defaultWarehouseId, quotedWarehouseMismatch } from "../../shipping-warehouse-rules";

import { WarehouseOptionList } from "./WarehouseOptionList";

import type { useShippingWarehouseOptions } from "../../shipping-warehouse-queries";
import type { ShippingWarehouseOptions } from "../../shipping-warehouse-schemas";

const L = ORDER_SHIPPING_WAREHOUSE_LABELS.dialog;

/** Không kho nào in được cả đơn: khai cách in ở Xưởng in rồi chọn lại. */
function NonePrintsNotice() {
  const canOpenWorkshops = useCan(WORKSHOP_PERMISSIONS.read);
  return (
    <Notice tone="warning">
      {L.nonePrints}{" "}
      {canOpenWorkshops && (
        <Link
          href={ADMIN_ROUTES.workshops}
          className="text-accent-text font-medium hover:underline"
        >
          {WORKSHOP_CHOICE_LABELS.goToWorkshops}
        </Link>
      )}
    </Notice>
  );
}

/** Nội dung danh sách: đang tải / lỗi / rỗng / lý do khoá / danh sách kho để chọn. */
export function WarehouseOptionsBody({
  options,
  value,
  onChange,
  error,
}: {
  options: ReturnType<typeof useShippingWarehouseOptions>;
  value: string;
  onChange: (warehouseId: string) => void;
  error: string | undefined;
}) {
  // Chọn sẵn kho của báo giá (còn hoạt động), không thì kho gợi ý — một lần, khi danh sách vừa tải; vẫn phải bấm xác nhận.
  // Kho bị khoá hoặc không in được cả đơn thì không.
  const preselected = useRef(false);
  const locked = options.data ? options.data.changeLock !== "NONE" : false;
  const initial =
    options.data && !locked
      ? defaultWarehouseId(
          options.data.warehouses,
          options.data.chosenWarehouseId,
          options.data.quotedWarehouse?.warehouseId,
        )
      : "";
  useEffect(() => {
    if (preselected.current || !initial || value) return;
    preselected.current = true;
    onChange(initial);
  }, [initial, value, onChange]);
  if (options.isPending) return <p className="text-ink-secondary text-[0.8125rem]">{L.loading}</p>;
  if (options.isError) {
    return (
      <p role="alert" className="text-danger text-[0.8125rem]">
        {L.failed}
      </p>
    );
  }
  const data: ShippingWarehouseOptions = options.data;
  const quotedName = quotedWarehouseMismatch(data.quotedWarehouse, value);
  if (data.warehouses.length === 0) {
    return <p className="text-ink-secondary text-[0.8125rem]">{L.empty}</p>;
  }
  return (
    <div className="space-y-3">
      {data.changeLock !== "NONE" && <Notice tone="info">{L.changeLock[data.changeLock]}</Notice>}
      {!locked && !data.warehouses.some((w) => w.printsEveryLine) && <NonePrintsNotice />}
      <WarehouseOptionList
        warehouses={data.warehouses}
        value={value}
        chosenWarehouseId={data.chosenWarehouseId}
        onChange={onChange}
        error={error}
        disabled={locked}
      />
      {quotedName && <Notice tone="warning">{L.quotedFee(quotedName)}</Notice>}
    </div>
  );
}
