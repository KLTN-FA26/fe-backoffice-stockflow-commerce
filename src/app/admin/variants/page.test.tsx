import { describe, expect, it, vi } from "vitest";

import LegacyVariantAttributeDetailPage from "./[id]/page";

const { redirect } = vi.hoisted(() => ({ redirect: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect }));

describe("màn Thuộc tính biến thể cũ (dữ liệu mẫu) → từ điển thuộc tính thật", () => {
  it("/admin/variants/[id] vẫn chuyển hướng về /admin/attributes; /admin/variants nay là danh sách quy cách", () => {
    LegacyVariantAttributeDetailPage();
    expect(redirect).toHaveBeenCalledWith("/admin/attributes");
  });
});
