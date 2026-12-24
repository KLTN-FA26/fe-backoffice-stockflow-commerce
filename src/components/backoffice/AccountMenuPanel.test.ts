import { describe, expect, it } from "vitest";

import { initials } from "./AccountMenuPanel";

describe("initials — chữ tắt trên avatar", () => {
  it("lấy chữ đầu của hai từ cuối", () => {
    expect(initials("Trần Văn Lái")).toBe("VL");
    expect(initials("Nam")).toBe("N");
  });

  it("bỏ phần chú ở cuối tên: trong ngoặc hoặc sau dấu gạch", () => {
    expect(initials("Lê Thị Lan (Sale)")).toBe("TL");
    expect(initials("Trần Văn Lái - DNI (demo)")).toBe("VL");
  });
});
