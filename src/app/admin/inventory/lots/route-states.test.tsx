import { existsSync } from "node:fs";
import { join } from "node:path";

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import LotNotFound from "./[lotId]/not-found";

/**
 * Các route mới của đợt 1 đều có đủ bốn file trạng thái (R6 B1: page + error + loading + not-found) — kể cả chi tiết lô,
 * nơi `notFound()` / lỗi render trước đây rơi về trang trạng thái của danh sách cha.
 */
const ADMIN = join(process.cwd(), "src", "app", "admin");
const WAVE_1_ROUTES = [
  "order-progress",
  join("reports", "stock-summary"),
  join("payment", "payment-schedules"),
  join("inventory", "lots"),
  join("inventory", "lots", "[lotId]"),
];

describe("route đợt 1 — file trạng thái", () => {
  it.each(WAVE_1_ROUTES)("%s có page, error, loading, not-found", (route) => {
    for (const file of ["page.tsx", "error.tsx", "loading.tsx", "not-found.tsx"])
      expect(existsSync(join(ADMIN, route, file)), `${route}/${file}`).toBe(true);
  });

  it("chi tiết lô không tìm thấy → nói rõ và dẫn về danh sách lô", () => {
    render(<LotNotFound />);
    expect(screen.getByText("Không tìm thấy lô")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Về danh sách lô" })).toHaveAttribute(
      "href",
      "/admin/inventory/lots",
    );
  });
});
