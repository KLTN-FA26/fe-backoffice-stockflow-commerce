import { describe, expect, it } from "vitest";

import { placedWorkRows } from "./work-home-rows";

describe("coordinator media queue", () => {
  it("places the actual NEEDS_MEDIA endpoint in the production work area", () => {
    const item = placedWorkRows("operations", "2026-12-04", () => true).find(
      ({ row }) => row.key === "sample-needs-media",
    );
    expect(item?.row).toMatchObject({
      label: "Vòng mẫu cần thêm ảnh",
      path: "/production-orders/sample-queue",
      params: { state: "NEEDS_MEDIA" },
    });
  });
});
