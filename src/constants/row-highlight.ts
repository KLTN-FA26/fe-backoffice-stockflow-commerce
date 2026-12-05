/**
 * Làm nổi dòng vừa tạo / vừa chạm tới khi người dùng sang trang bằng nút của toast ("Cất hàng theo phiếu →", "Xem phiếu
 * nhận →"). Id đi trên URL `?highlight=<id>[,<id>]`, dùng một lần rồi bị xoá khỏi URL (F5 / quay lại không làm nổi lại).
 */

/** Tên tham số URL (nuqs, danh sách cách nhau bằng dấu phẩy). */
export const ROW_HIGHLIGHT_PARAM = "highlight";

/**
 * Thời gian (ms): hiện rõ `visible` rồi mờ dần trong `fade` (CSS transition). Người bật `prefers-reduced-motion`: không
 * mờ dần, gỡ hẳn sau `visible`.
 */
export const ROW_HIGHLIGHT_MS = { visible: 2000, fade: 1000 } as const;

/** Giai đoạn của một dòng được làm nổi: `on` = đang tô, `fading` = đang mờ dần. */
export type RowHighlightPhase = "on" | "fading";

/**
 * Class của dòng bảng. Nền cảnh báo nhạt (`bg-warning/10`) + vạch trái 3px (`--warning`, vẽ bằng inset shadow trên ô đầu
 * vì `tr` không vẽ được shadow trong bảng gộp viền); chỉ dùng token. `fading` bỏ tông và có transition `fade` ms — chuyển
 * từ tô sang không tô nên mờ dần; `motion-reduce` bỏ transition.
 */
export const ROW_HIGHLIGHT_CLASS = {
  on: "bg-warning/10 hover:bg-warning/10 [&>td:first-child]:shadow-[inset_3px_0_0_var(--warning)]",
  fading:
    "transition-[background-color] duration-1000 ease-out motion-reduce:transition-none [&>td:first-child]:transition-shadow [&>td:first-child]:duration-1000 [&>td:first-child]:ease-out motion-reduce:[&>td:first-child]:transition-none",
} as const satisfies Record<RowHighlightPhase, string>;
