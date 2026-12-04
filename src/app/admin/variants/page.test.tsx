import { describe, expect, it, vi } from "vitest";

import LegacyVariantDetailPage from "../products/[id]/variants/[variantId]/page";

const { redirect } = vi.hoisted(() => ({ redirect: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect }));

describe("chi tiết quy cách là trang con của Quy cách", () => {
  it("link cũ /admin/products/[id]/variants/[variantId] chuyển về /admin/variants/[variantId]", async () => {
    await LegacyVariantDetailPage({ params: Promise.resolve({ id: "p-1", variantId: "v-1" }) });
    expect(redirect).toHaveBeenCalledWith("/admin/variants/v-1");
  });
});
