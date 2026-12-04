import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useForm, useWatch } from "react-hook-form";
import { afterEach, describe, expect, it, vi } from "vitest";

import { bePage, mockApi, renderScreen } from "@/test/api-screen";

import { QUOTE_DRAFT_PLATE_UNPRICED } from "../__fixtures__/quote-ds02";
import { DesiredDeliveryHint } from "../components/form/DesiredDeliveryHint";
import { quoteDtoSchema } from "../schemas";

import type { Quote, QuoteFormValues } from "../types";

afterEach(() => vi.restoreAllMocks());

const quote = quoteDtoSchema.parse(QUOTE_DRAFT_PLATE_UNPRICED);

function Harness({ value }: { value: Quote }) {
  const form = useForm<QuoteFormValues>({ defaultValues: { plannedDeliveryBatches: "1" } });
  const batches = useWatch({ control: form.control, name: "plannedDeliveryBatches" });
  return (
    <>
      <output aria-label="số đợt">{batches}</output>
      <DesiredDeliveryHint form={form} quote={value} />
    </>
  );
}

function render(request: Record<string, unknown> | null) {
  mockApi("SALES_STAFF", {
    get: {
      "/design-project-quote-requests": () =>
        bePage(request ? [{ id: "r1", quoteId: quote.id, ...request }] : []),
    },
  });
  renderScreen(<Harness value={quote} />, "SALES_STAFF");
}

describe("kế hoạch 2 §C — form báo giá: ngày khách muốn giao", () => {
  it("yêu cầu gốc có 2 ngày → hiện ngày, nút đặt 2 đợt theo khách", async () => {
    render({
      desiredDeliveryDate: "2026-12-09",
      desiredDeliveryDates: ["2026-12-09", "2026-12-23"],
    });
    expect(
      await screen.findByText("Khách muốn giao 2 đợt: 09/12/2026, 23/12/2026"),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Đặt 2 đợt giao theo khách" }));
    await waitFor(() => expect(screen.getByLabelText("số đợt")).toHaveTextContent("2"));
    expect(screen.queryByRole("button", { name: /Đặt 2 đợt/ })).toBeNull();
  });

  it("BE cũ chỉ có một ngày → một đợt, số đợt đã đúng nên không có nút", async () => {
    render({ desiredDeliveryDate: "2026-12-09" });
    expect(await screen.findByText("Khách muốn giao 1 đợt: 09/12/2026")).toBeInTheDocument();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("không lập từ yêu cầu → không hiện gì", async () => {
    render(null);
    await waitFor(() => expect(screen.getByLabelText("số đợt")).toHaveTextContent("1"));
    expect(screen.queryByText(/Khách muốn giao/)).toBeNull();
  });
});
