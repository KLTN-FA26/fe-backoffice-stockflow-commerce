/**
 * Lưu / gửi bị chặn (kế hoạch 2 bước 5): đưa con trỏ tới ô lỗi đầu tiên theo thứ tự trên màn hình và cuộn tới nó. Chạy
 * sau một nhịp để React kịp vẽ `aria-invalid` của lỗi vừa đặt. `scrollIntoView` không có trong jsdom → gọi có điều kiện.
 */
export function focusFirstInvalid(root: ParentNode = document): void {
  setTimeout(() => {
    const target = root.querySelector<HTMLElement>('[aria-invalid="true"]');
    if (!target) return;
    target.focus();
    target.scrollIntoView?.({ block: "center" });
  }, 0);
}

/** Đưa con trỏ tới một ô theo `id` (vd ô địa chỉ giao khi "Lưu và gửi" còn thiếu địa chỉ). */
export function focusFieldById(id: string): void {
  setTimeout(() => {
    const target = document.getElementById(id);
    if (!target) return;
    target.focus();
    target.scrollIntoView?.({ block: "center" });
  }, 0);
}
