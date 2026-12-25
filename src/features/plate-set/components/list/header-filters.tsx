"use client";

import { CUSTOMER_PERMISSIONS, WORKSHOP_PERMISSIONS } from "@/constants";
import { PLATE_SET_EXPIRING_PRESETS, PLATE_SET_LABELS } from "@/constants/labels-plate-set";
import { PLATE_SET_DISPLAY_STATUS_LABELS, PLATE_SET_FILTER_STATUSES } from "@/constants/plate-set";
import { workshopWithWarehouse } from "@/lib/references/workshop-options";

import { CustomerPicker } from "@/components/backoffice/CustomerPicker";
import { HeaderFilterPopover, HeaderOptionFilter } from "@/components/shared/ColumnHeaderFilter";

import type { PlateSetDisplayStatus } from "@/constants/plate-set";
import type { ReactNode } from "react";
import type { PermissionCode } from "@/lib/auth";
import type { WorkshopRef } from "@/lib/references/workshop-options";
import type { PlateSetListState } from "./usePlateSetListState";

const F = PLATE_SET_LABELS.filter;

export const PLATE_SET_STATUS_OPTIONS = PLATE_SET_FILTER_STATUSES.map((value) => ({
  value,
  label: PLATE_SET_DISPLAY_STATUS_LABELS[value],
}));

export const EXPIRING_OPTIONS = PLATE_SET_EXPIRING_PRESETS.map((days) => ({
  value: String(days),
  label: F.expiringChip(days),
}));

export const isPlateSetStatus = (value: string | null): value is PlateSetDisplayStatus =>
  PLATE_SET_FILTER_STATUSES.some((status) => status === value);

/**
 * Lọc trên header cột (backoffice-erp-ui A5): trạng thái, nơi giữ (cần `workshops:READ` để có danh sách xưởng),
 * khách (cần `customer-customers:READ`), sắp hết hạn. Tham số đến từ link vẫn có chip để bỏ.
 */
export function plateSetHeaderFilters(
  s: PlateSetListState,
  can: (code: PermissionCode) => boolean,
  workshops: readonly WorkshopRef[],
): Partial<Record<string, ReactNode>> {
  const common = {
    searchPlaceholder: PLATE_SET_LABELS.optionSearch,
    emptyLabel: PLATE_SET_LABELS.optionEmpty,
  };
  return {
    status: (
      <HeaderOptionFilter
        {...common}
        label={F.status}
        value={s.status}
        options={PLATE_SET_STATUS_OPTIONS}
        onChange={(next) => s.setStatus(isPlateSetStatus(next) ? next : null)}
      />
    ),
    holder: can(WORKSHOP_PERMISSIONS.read) && (
      <HeaderOptionFilter
        {...common}
        label={F.holder}
        value={s.holderId || null}
        options={workshops.map((workshop) => ({
          value: workshop.id,
          label: workshopWithWarehouse(workshop),
        }))}
        onChange={(next) => s.setHolderId(next ?? "")}
      />
    ),
    keepUntil: (
      <HeaderOptionFilter
        {...common}
        label={F.expiring}
        value={s.expiring == null ? null : String(s.expiring)}
        options={EXPIRING_OPTIONS}
        onChange={(next) => s.setExpiring(next == null ? null : Number(next))}
      />
    ),
    skus: can(CUSTOMER_PERMISSIONS.read) && (
      <HeaderFilterPopover
        label={F.customer}
        active={s.customerId !== ""}
        onClear={() => s.setCustomerId("")}
        className="w-80"
      >
        <div className="px-1 pt-1">
          <CustomerPicker
            mode="filter"
            labelHidden
            idPrefix="plate-set-customer"
            value={s.customerId}
            onChange={s.setCustomerId}
          />
        </div>
      </HeaderFilterPopover>
    ),
  };
}
