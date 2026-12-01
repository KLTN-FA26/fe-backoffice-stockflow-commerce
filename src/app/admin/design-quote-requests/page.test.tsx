import { describe, expect, it, vi } from "vitest";

import LegacyDesignQuoteRequestsPage from "./page";

const { redirect } = vi.hoisted(() => ({ redirect: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect }));

describe("hộp yêu cầu báo giá từng bản (đã bỏ) → hộp yêu cầu báo giá dự án", () => {
  it("link cũ không query chuyển về /admin/design-project-quote-requests", async () => {
    await LegacyDesignQuoteRequestsPage({ searchParams: Promise.resolve({}) });
    expect(redirect).toHaveBeenLastCalledWith("/admin/design-project-quote-requests");
  });

  it("giữ query của link cũ (thông báo in-app, lọc trạng thái / khách)", async () => {
    await LegacyDesignQuoteRequestsPage({
      searchParams: Promise.resolve({ status: "OPEN", customerId: "c-1", ready: ["true"] }),
    });
    expect(redirect).toHaveBeenLastCalledWith(
      "/admin/design-project-quote-requests?status=OPEN&customerId=c-1&ready=true",
    );
  });
});
