"use client";

import { useId } from "react";

import { CUSTOMER_SKU_ACTION_LABELS, CUSTOMER_SKU_PAGE_LABELS as L } from "@/constants";
import { usePermissionChecker } from "@/lib/auth";
import {
  CUSTOMER_SKU_ACTION_ICONS,
  useCustomerSkuTransition,
} from "@/components/backoffice/CustomerSkuTransition";
import { FACT_CODE_CLASS } from "@/components/shared/fact-classes";
import { ActionTrigger, ObjectActions } from "@/components/shared/ObjectActions";
import { ObjectHeader } from "@/components/shared/ObjectPage";
import { StatusDot } from "@/components/shared/StatusDot";

import { allowedCustomerSkuActions } from "../../lifecycle";

import type { AllowedCustomerSkuAction } from "../../lifecycle";
import type { CustomerSkuItem } from "../../types";

/**
 * Đầu trang SKU khách: tên, trạng thái, SKU; bên phải là việc chính (tạm chặn / kích hoạt lại), ngừng dùng trong "⋯".
 * Nút theo `allowedCustomerSkuActions` (docs 01 §5.2; UI-only, Backend phải re-check).
 */
export function CustomerSkuObjectHeader({ item }: { item: CustomerSkuItem }) {
  const reasonId = useId();
  const { start, busy, feedback } = useCustomerSkuTransition();
  const actions = allowedCustomerSkuActions(item, usePermissionChecker());
  const primary = actions.find(({ action }) => action !== "obsolete");
  const menu = actions.filter(({ action }) => action === "obsolete");
  const locked = actions.some((action) => action.locked);
  const trigger = ({ action, locked: off }: AllowedCustomerSkuAction) => (
    <ActionTrigger
      key={action}
      icon={CUSTOMER_SKU_ACTION_ICONS[action]}
      label={CUSTOMER_SKU_ACTION_LABELS[action]}
      danger={action === "obsolete"}
      disabled={busy || off}
      describedBy={off ? reasonId : undefined}
      onClick={() => start(item, action)}
    />
  );
  return (
    <>
      <ObjectHeader
        name={item.name}
        status={<StatusDot domain="sku" status={item.status} size="sm" withIcon />}
        // Không qua `code` của ObjectHeader: nó rút gọn chuỗi dài, SKU phải đọc đủ
        meta={<span className={`${FACT_CODE_CLASS} text-ink-primary`}>{item.sku}</span>}
        actions={
          actions.length > 0 && (
            <>
              <ObjectActions
                primary={primary && trigger(primary)}
                menuLabel={L.detail.moreActions}
                hasMenu={menu.length > 0}
              >
                {menu.map(trigger)}
              </ObjectActions>
              {locked && (
                <p id={reasonId} className="text-ink-tertiary max-w-80 text-xs lg:text-right">
                  {L.activateBlocked}
                </p>
              )}
            </>
          )
        }
      />
      {feedback}
    </>
  );
}
