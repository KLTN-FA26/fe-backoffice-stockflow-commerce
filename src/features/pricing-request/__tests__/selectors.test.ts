import { describe, expect, it } from "vitest";

import { pricingRequestFormSchema } from "../input-schemas";
import {
  bodyFromForm,
  evenSplit,
  formFromRequest,
  resizeBatches,
  stripPosition,
  withDesiredBatches,
} from "../selectors";
import { pricingRequest } from "./fixtures";

describe("selectors của yêu cầu xin giá", () => {
  it("chia đều số thùng, phần dư vào các đợt đầu", () => {
    expect(evenSplit(10, 3)).toEqual([4, 3, 3]);
    expect(evenSplit(0, 2)).toEqual([0, 0]);
  });

  it("thanh tiến độ: theo luồng, đã lập báo giá là qua hết, trả lại đứng ở bước đã rời", () => {
    expect(stripPosition(pricingRequest({ status: "AWAITING_COST" })).current).toBe(1);
    expect(stripPosition(pricingRequest({ status: "QUOTED" })).current).toBe(4);
    const returned = pricingRequest({
      status: "RETURNED",
      returned: { at: "x", by: { id: "u", name: "U" }, reason: "r", from: "COSTING" },
    });
    expect(stripPosition(returned)).toMatchObject({ current: 1, alert: { index: 1 } });
    expect(stripPosition(pricingRequest({ status: "CANCELLED" })).endTone).toBe("muted");
  });

  it("đổi số đợt chia lại dòng không còn khớp; thân yêu cầu bỏ ngày trống và ghi chú rỗng", () => {
    const form = formFromRequest(pricingRequest());
    expect(resizeBatches(form.lines, 3)[0]?.batchCartons).toEqual([14, 13, 13]);
    const body = bodyFromForm({ ...form, deliveryDates: ["", ""], salesNote: "  " });
    expect(body).toMatchObject({ deliveryDates: [], salesNote: null, batchCount: 2 });
    expect(body.lines[0]).toMatchObject({ sku: "LY-12OZ", cartons: 40, batchCartons: [20, 20] });
  });

  it("số đợt khách muốn (§10) là số đợt ban đầu: chia lại dòng, bỏ ngày thừa; vắng / ngoài 1..20 giữ prefill", () => {
    const form = {
      ...formFromRequest(pricingRequest()),
      deliveryDates: ["2027-01-05", "2027-01-20"],
    };
    const three = withDesiredBatches(form, 3, 20);
    expect(three.batchCount).toBe(3);
    expect(three.lines[0]?.batchCartons).toEqual([14, 13, 13]);
    const one = withDesiredBatches(form, 1, 20);
    expect(one).toMatchObject({ batchCount: 1, deliveryDates: ["2027-01-05"] });
    expect(one.lines[0]?.batchCartons).toEqual([40]);
    expect(withDesiredBatches(form, null, 20)).toBe(form);
    expect(withDesiredBatches(form, 21, 20)).toBe(form);
  });

  it("form: tổng các đợt phải bằng số thùng, SKU không trùng, đợt nào cũng có thùng", () => {
    const form = { ...formFromRequest(pricingRequest()), revisionReason: null };
    expect(pricingRequestFormSchema.safeParse(form).success).toBe(true);
    const line = form.lines[0]!;
    const bad = pricingRequestFormSchema.safeParse({
      ...form,
      lines: [{ ...line, batchCartons: [40, 0] }, { ...line }],
    });
    const paths = bad.success ? [] : bad.error.issues.map((issue) => issue.path.join("."));
    expect(paths).toEqual(expect.arrayContaining(["lines.1.sku"]));
    const empty = pricingRequestFormSchema.safeParse({
      ...form,
      lines: [{ ...line, batchCartons: [40, 0] }],
    });
    expect(empty.success ? [] : empty.error.issues.map((issue) => issue.path.join("."))).toContain(
      "batchCount",
    );
  });
});
