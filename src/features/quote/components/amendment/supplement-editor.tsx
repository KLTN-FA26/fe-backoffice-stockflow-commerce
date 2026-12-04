import { SupplementLineLead } from "./SupplementLineLead";
import { SupplementLinesFooter } from "./SupplementLinesFooter";

import type { SupplementLines } from "./useSupplementLines";

/** Phần báo giá bổ sung của bảng dòng hàng (`QuoteLinesEditor.supplement`); null với báo giá thường. */
export function supplementEditorProps(supplement: SupplementLines | null) {
  if (!supplement) return null;
  return {
    lead: (index: number) => (
      <SupplementLineLead
        index={index}
        role={supplement.roleOf(index)}
        before={supplement.beforeOf(index)}
      />
    ),
    // Dòng giữ / đổi một dòng đơn: SKU cố định (đổi SKU là bỏ dòng đó và thêm SKU mới).
    skuLocked: (index: number) => !!supplement.beforeOf(index),
    removeLine: supplement.removeLine,
    footer: <SupplementLinesFooter editor={supplement} />,
  };
}
