/**
 * Tên kiểu vùng in (`printLayout` / `layout`). "Một mặt", "Quấn quanh thân" nói đủ cho ly và túi, còn hộp phải nói rõ là
 * in mặt nào. Màn cách in biết hình dạng (`shape`) của loại sản phẩm; bản thiết kế, dòng đơn và báo giá thì BE gửi kèm
 * loại model (`modelKind`).
 */

import { PRINT_LAYOUT_LABELS } from "@/constants/labels-design-sales";
import { PRINT_BOX_LAYOUT_LABELS } from "@/constants/labels-print-method";

export const layoutName = (shape: string | null | undefined, layout: string): string =>
  (shape === "BOX" ? PRINT_BOX_LAYOUT_LABELS[layout] : undefined) ??
  PRINT_LAYOUT_LABELS[layout] ??
  layout;

export const printLayoutName = (layout: string, modelKind: string | null | undefined): string =>
  layoutName(modelKind === "parametric-box" ? "BOX" : null, layout);
