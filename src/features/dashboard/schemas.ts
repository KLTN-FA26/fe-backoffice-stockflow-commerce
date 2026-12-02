import { z } from "zod";

// Only the paging total is read: counters never look at the rows.
export const countPageDto = z.object({ totalElements: z.number().int().nonnegative() });

/** G-1 `GET /production-progress`: số dòng (đợt) của trang và số đơn khác nhau của mọi dòng khớp. */
export const progressCountDto = z.object({
  rows: z.object({ totalElements: z.number().int().nonnegative() }),
  orderCount: z.number().int().nonnegative(),
});

/** Danh sách không phân trang (vd `GET /identity/roles`): chỉ đếm phần tử, không đọc nội dung. */
export const listCountDto = z.array(z.unknown());

/** Q-7 `GET /orders/delivery-failures/count` → `CountResponse`. */
export const countResponseDto = z.object({ count: z.number().int().nonnegative() });
