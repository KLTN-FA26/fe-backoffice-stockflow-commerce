import { describe, expect, it } from "vitest";

import { FREIGHT_OVERRUN_STATUS_LABELS as LABELS } from "@/constants/labels-freight";
import { FREIGHT_OVERRUN_REVIEW_STATUSES } from "@/constants/statuses";
import { statusLabelVi, toneOf } from "@/lib/status-map";

describe("nhãn trạng thái yêu cầu duyệt vượt ngân sách (VC-12) — theo domain, một nguồn", () => {
  it.each(FREIGHT_OVERRUN_REVIEW_STATUSES)(
    "%s trong domain shipment lấy nhãn của màn",
    (status) => {
      expect(statusLabelVi(status, "shipment")).toBe(LABELS[status]);
    },
  );

  it("không đổi nhãn REQUESTED / REJECTED / WITHDRAWN của domain khác", () => {
    expect(statusLabelVi("REQUESTED")).toBeUndefined();
    expect(statusLabelVi("REQUESTED", "rma")).toBeUndefined();
    expect(statusLabelVi("REJECTED", "po")).toBe("NCC từ chối");
    expect(statusLabelVi("REJECTED", "stock")).toBe("Từ chối");
    expect(statusLabelVi("WITHDRAWN", "stock")).toBe("Đã rút yêu cầu");
  });

  it("REQUESTED đang chờ người duyệt → tone warning", () => {
    expect(toneOf("REQUESTED")).toBe("warning");
  });
});
