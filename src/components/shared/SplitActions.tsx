"use client";

import { ObjectActions } from "./ObjectActions";

import type { ReactNode } from "react";

/**
 * Nút split cho nhóm thao tác nằm cạnh nhau trong một khối (backoffice-erp-ui mục 24), kiểu "develop ▾" của GitHub: MỘT nút
 * chính nền đậm + nút "▾" dính liền mở danh sách các thao tác phụ. Không còn hàng ≥ 3 nút ngang hàng.
 *
 * Dựng trên `ObjectActions` / `ActionTrigger` nên thao tác nào cũng tự giữ dialog của nó (menu luôn được dựng, chỉ ẩn khi
 * đóng). Thứ tự các mục: việc thường trước, việc phá huỷ (`danger`, chữ đỏ) đặt CUỐI. Nút "▾" là nút thường trong thứ tự Tab;
 * Enter / Space mở, Esc đóng và trả tiêu điểm về nút. Không chứa nghiệp vụ.
 */
export function SplitActions({
  primary,
  menuLabel,
  hasMenu,
  quiet,
  children,
}: {
  /** Nút chính — một `ActionTrigger` (hoặc component thao tác dùng nó). */
  primary: ReactNode;
  /** Tên truy cập của nút "▾", vd "Thao tác khác với xe". */
  menuLabel: string;
  /** Có mục nào trong danh sách — không có thì chỉ còn nút chính. */
  hasMenu: boolean;
  /** Nút viền — trang đã có nút chính ở chỗ khác. */
  quiet?: boolean;
  /** Các mục của danh sách: các `ActionTrigger`. */
  children?: ReactNode;
}) {
  return (
    <ObjectActions primary={primary} menuLabel={menuLabel} hasMenu={hasMenu} quiet={quiet} split>
      {children}
    </ObjectActions>
  );
}
