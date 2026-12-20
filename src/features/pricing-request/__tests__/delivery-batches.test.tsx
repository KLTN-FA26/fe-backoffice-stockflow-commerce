/**
 * Đợt giao của form yêu cầu xin giá (BE `PricingRequest.requireDates`, `DeliveryBatchSplit`): nhiều đợt thì ngày đợt 1
 * là ngày giao mong muốn (một giá trị), ngày điền liền từ đợt 1; số thùng của dòng là tổng các đợt; 400
 * PRICING_REQUEST_BATCHES_INVALID gắn đúng ô theo trường BE nêu.
 */
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { PRICING_REQUEST_FORM_LABELS } from "@/constants/labels-pricing-request-form";
import { ApiError } from "@/lib/api/error";
import { mockBatchDatesRefusal } from "@/lib/api/mock-pricing-request-store";
import { renderWithProviders } from "@/test/render";

import { DeliveryFields } from "../components/form/DeliveryFields";
import { LineRow } from "../components/form/LineRow";
import { pricingErrorMessage, pricingFieldErrors } from "../errors";
import { pricingRequestFormSchema } from "../input-schemas";
import { batchDates, bodyFromForm, formFromRequest } from "../selectors";
import { pricingRequest } from "./fixtures";

const E = PRICING_REQUEST_FORM_LABELS.errors;
const base = () => ({ ...formFromRequest(pricingRequest()), revisionReason: null });
const issuesOf = (form: unknown) => {
  const result = pricingRequestFormSchema.safeParse(form);
  return result.success
    ? {}
    : Object.fromEntries(result.error.issues.map((i) => [i.path.join("."), i.message]));
};

describe("ngày giao theo đợt", () => {
  it("nhiều đợt: ngày đợt 1 là ngày mong muốn; thân yêu cầu gửi ngày đầu = ngày mong muốn", () => {
    const form = {
      ...base(),
      requestedDeliveryDate: "2099-01-05",
      deliveryDates: ["1999-01-01", "2099-01-20"],
    };
    expect(batchDates(form)).toEqual(["2099-01-05", "2099-01-20"]);
    expect(issuesOf(form)).toEqual({});
    const body = bodyFromForm(form);
    expect(body.deliveryDates).toEqual(["2099-01-05", "2099-01-20"]);
    expect(body.deliveryDates[0]).toBe(body.requestedDeliveryDate);
  });

  it("ngày đợt sau mà trống ngày đợt 1 → lỗi ở ô ngày các đợt, nói đúng nguyên nhân", () => {
    const form = { ...base(), requestedDeliveryDate: null, deliveryDates: ["", "2099-01-20"] };
    expect(issuesOf(form)).toEqual({ deliveryDates: E.dateFirst });
  });

  it("bỏ trống đợt giữa → lỗi; ngày không tăng dần → lỗi", () => {
    const three = {
      ...base(),
      batchCount: 3,
      lines: base().lines.map((l) => ({ ...l, batchCartons: [14, 13, 13] })),
    };
    expect(
      issuesOf({
        ...three,
        requestedDeliveryDate: "2099-01-05",
        deliveryDates: ["", "", "2099-02-01"],
      }),
    ).toEqual({ deliveryDates: E.datesGap });
    expect(
      issuesOf({
        ...three,
        requestedDeliveryDate: "2099-01-05",
        deliveryDates: ["", "2099-01-05"],
      }),
    ).toEqual({ deliveryDates: E.datesOrder });
  });

  it("một đợt: chỉ ngày mong muốn, gửi đúng một ngày (hoặc không ngày nào)", () => {
    const one = {
      ...base(),
      batchCount: 1,
      lines: base().lines.map((l) => ({ ...l, batchCartons: [40] })),
      requestedDeliveryDate: "2099-01-05",
      deliveryDates: ["2099-03-01"],
    };
    expect(bodyFromForm(one).deliveryDates).toEqual(["2099-01-05"]);
    expect(bodyFromForm({ ...one, requestedDeliveryDate: null }).deliveryDates).toEqual([]);
  });

  it("nhiều đợt: không có ô 'Ngày giao mong muốn' riêng, ô Đợt 1 sửa ngày mong muốn", () => {
    const onChange = vi.fn();
    renderWithProviders(
      <DeliveryFields
        form={{ ...base(), requestedDeliveryDate: "2099-01-05" }}
        errors={{}}
        onChange={onChange}
      />,
    );
    expect(screen.queryByText(PRICING_REQUEST_FORM_LABELS.requestedDate)).not.toBeInTheDocument();
    expect(screen.getByLabelText("Đợt 1")).toHaveValue("05/01/2099");
  });
});

describe("số thùng là tổng các đợt", () => {
  it("sửa số thùng một đợt → số thùng của dòng theo tổng", () => {
    const line = base().lines[0]!; // 40 = 20 + 20
    const onChange = vi.fn();
    render(
      <table>
        <tbody>
          <LineRow line={line} batchCount={2} onChange={onChange} onRemove={vi.fn()} />
        </tbody>
      </table>,
    );
    fireEvent.change(screen.getByLabelText(`Đợt 2 ${line.sku}`), { target: { value: "30" } });
    expect(onChange).toHaveBeenCalledWith({ batchCartons: [20, 30], cartons: 50 });
  });
});

describe("400 PRICING_REQUEST_BATCHES_INVALID", () => {
  const refusal = (field: string) =>
    new ApiError(400, "PRICING_REQUEST_BATCHES_INVALID", "x", { [field]: "x" });

  it("theo trường BE nêu: ngày / tổng đợt / đợt trống / số đợt, đúng câu và đúng ô", () => {
    expect(pricingFieldErrors(refusal("deliveryDates"))).toEqual({ deliveryDates: E.datesInvalid });
    expect(pricingErrorMessage(refusal("deliveryDates"))).toBe(`${E.datesInvalid}.`);
    expect(pricingFieldErrors(refusal("lines[0].batchCartons"))).toEqual({
      "lines.0.batchCartons": E.batchSum,
    });
    expect(pricingFieldErrors(refusal("batches[1]"))).toEqual({ "batches.1": E.emptyBatch(2) });
    expect(pricingFieldErrors(refusal("batchCount"))).toEqual({ batchCount: E.batchCount });
  });

  it("không nêu trường → câu chung trung tính", () => {
    const bare = new ApiError(400, "PRICING_REQUEST_BATCHES_INVALID", "x");
    expect(pricingFieldErrors(bare)).toEqual({});
    expect(pricingErrorMessage(bare)).toBe("Đợt giao chưa hợp lệ.");
  });
});

describe("mock như BE", () => {
  it("ngày đầu khác ngày mong muốn → từ chối ở trường deliveryDates; khớp / không ngày → nhận", () => {
    const at = (requestedDeliveryDate: string | null, deliveryDates: string[]) =>
      mockBatchDatesRefusal({ batchCount: 2, requestedDeliveryDate, deliveryDates });
    expect(at(null, ["2099-01-20"])).toMatchObject({ field: "deliveryDates" });
    expect(at("2099-01-05", ["2099-01-05", "2099-01-20"])).toBeNull();
    expect(at(null, [])).toBeNull();
    expect(bodyFromForm({ ...base(), requestedDeliveryDate: "2099-01-05" }).deliveryDates).toEqual([
      "2099-01-05",
    ]);
  });
});
