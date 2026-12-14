"use client";

import { useState } from "react";

import { OFFSET_RECEIPT_LABELS } from "@/constants/labels-payment-credit";
import { RECEIPT_KINDS } from "@/constants/payment";
import { usePermissionChecker } from "@/lib/auth/components/Can";
import { SegmentedControl } from "@/components/shared/SegmentedControl";

import { canRecordOffset } from "../../credit-lifecycle";

import type { ReceiptKind } from "@/constants/payment";

/**
 * Loại phiếu thu (P8, docs 15 §4.2 bước 6c): tiền ngân hàng hoặc đối trừ khoản trừ của khách. Chỉ cho chọn khi người lập
 * lập được phiếu thu và đọc được khoản trừ; đợt hay khoản phí đều được (TT-22, hợp đồng API P8 §L3). UI-only — Backend
 * phải re-check.
 */
export function useReceiptKind() {
  const can = usePermissionChecker();
  const [kind, setKind] = useState<ReceiptKind>("BANK");
  const allowed = canRecordOffset(can);
  return {
    offset: allowed && kind === "OFFSET",
    kindSwitch: allowed ? (
      <SegmentedControl
        label={OFFSET_RECEIPT_LABELS.kindLabel}
        value={kind}
        onChange={setKind}
        options={RECEIPT_KINDS.map((value) => ({
          value,
          label: OFFSET_RECEIPT_LABELS.kinds[value],
        }))}
      />
    ) : null,
  };
}
