/**
 * ADR-0021 (BE PR #680): the quote form checks the whole draft in ONE `POST /quotes/price-check` call, debounced; each
 * line shows the floor, the suggested price and the BE's verdict per break; a break with no cost offers "Xin giá vốn"
 * through the page's slot.
 */
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useForm } from "react-hook-form";
import { afterEach, describe, expect, it, vi } from "vitest";

import { PRICE_CHECK_VERDICT_LABELS as V } from "@/constants/labels-quote-costing";
import { PRICE_CHECK_LABELS as C } from "@/constants/labels-quote-price-check";
import { QUOTE_PRICE_CHECK } from "@/constants/quote-costing";

import { Button } from "@/components/ui/button";

import { FloorCell, SuggestedCell, VerdictCell } from "../components/form/LinePriceReference";
import { useDraftPriceCheck } from "../components/form/useLinePriceCheck";
import { linePriceCheckInput } from "../line-price-check-schemas";
import { mockApi, renderScreen } from "@/test/api-screen";

import type { RenderAskCost } from "../components/form/LinePriceReference";
import type { QuoteFormValues } from "../types";

afterEach(() => vi.restoreAllMocks());

type Line = {
  sku: string;
  cartons: string;
  cartonPrice: string;
  tiers?: { minQuantity: string; unitPrice: string }[];
};

function Harness({ lines, renderAskCost }: { lines: Line[]; renderAskCost?: RenderAskCost }) {
  const form = useForm<QuoteFormValues>({
    defaultValues: {
      lines: lines.map((line) => ({ tiers: [], ...line })),
    } as unknown as QuoteFormValues,
  });
  const check = useDraftPriceCheck(form, "c1", () => 1000);
  return (
    <>
      <Button onClick={() => form.setValue("lines.0.cartonPrice", "700000")}>Giá thứ hai</Button>
      <Button onClick={() => form.setValue("lines.0.cartonPrice", "600000")}>Giá cuối</Button>
      <Button onClick={() => form.setValue("lines.0.cartonPrice", "")}>Xoá giá</Button>
      {lines.map((line, index) => (
        <div key={line.sku} data-testid={`line-${index}`}>
          <FloorCell check={check.lineAt(index)} />
          <SuggestedCell check={check.lineAt(index)} />
          <VerdictCell
            check={check.lineAt(index)}
            sku={line.sku}
            quoteId="q1"
            renderAskCost={renderAskCost}
          />
        </div>
      ))}
    </>
  );
}

const tier = (sku: string, cartons: number, verdict: string, band = true) => ({
  lineNo: 1,
  sku,
  cartons,
  floorCartonPrice: band ? 550_000 : null,
  suggestedCartonPrice: band ? 650_000 : null,
  costValidUntil: band ? "2026-12-31" : null,
  verdict,
});
const answer = (tiers: ReturnType<typeof tier>[]) => ({
  customerId: "c1",
  needsApproval: tiers.some((item) => item.verdict === "BELOW_FLOOR"),
  ready: tiers.every((item) => item.floorCartonPrice !== null),
  tiers,
});

describe("kiểm giá cả bản nháp (ADR-0021)", () => {
  it("không gọi khi chưa có số thùng", async () => {
    const { post } = mockApi("SALES_STAFF", {});
    renderScreen(
      <Harness lines={[{ sku: "SKU", cartons: "", cartonPrice: "800000" }]} />,
      "SALES_STAFF",
    );
    await new Promise((resolve) => setTimeout(resolve, QUOTE_PRICE_CHECK.debounceMs + 50));
    expect(post).not.toHaveBeenCalled();
  });

  it("một lần gọi cho mọi dòng; giá sàn, giá đề xuất và kết luận của từng dòng", async () => {
    const { post } = mockApi("SALES_STAFF", {
      post: {
        [QUOTE_PRICE_CHECK.path]: () =>
          answer([
            { ...tier("A", 20, "BELOW_FLOOR"), lineNo: 1 },
            { ...tier("B", 30, "AT_OR_ABOVE_SUGGESTED"), lineNo: 2, floorCartonPrice: 400_000 },
          ]),
      },
    });
    renderScreen(
      <Harness
        lines={[
          { sku: "A", cartons: "20", cartonPrice: "500000" },
          { sku: "B", cartons: "30", cartonPrice: "" },
        ]}
      />,
      "SALES_STAFF",
    );
    expect(await screen.findByText(V.BELOW_FLOOR)).toBeInTheDocument();
    expect(screen.getByText(V.AT_OR_ABOVE_SUGGESTED)).toBeInTheDocument();
    expect(screen.getByTestId("line-0")).toHaveTextContent("550.000");
    expect(screen.getByTestId("line-0")).toHaveTextContent("650.000");
    expect(screen.getByTestId("line-1")).toHaveTextContent("400.000");
    expect(post).toHaveBeenCalledTimes(1);
    expect(post).toHaveBeenCalledWith(
      QUOTE_PRICE_CHECK.path,
      {
        customerId: "c1",
        lines: [
          { sku: "A", cartons: 20, cartonPrice: 500000 },
          { sku: "B", cartons: 30, cartonPrice: null },
        ],
      },
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
  });

  it("dòng cũ nhiều bậc: gửi các bậc theo giá thùng, hiện từng bậc", async () => {
    const { post } = mockApi("SALES_STAFF", {
      post: {
        [QUOTE_PRICE_CHECK.path]: () =>
          answer([tier("A", 20, "DISCRETION"), tier("A", 50, "BELOW_FLOOR")]),
      },
    });
    renderScreen(
      <Harness
        lines={[
          {
            sku: "A",
            cartons: "60",
            cartonPrice: "",
            tiers: [
              { minQuantity: "20", unitPrice: "600" },
              { minQuantity: "50", unitPrice: "500" },
            ],
          },
        ]}
      />,
      "SALES_STAFF",
    );
    expect(await screen.findByText(V.DISCRETION)).toBeInTheDocument();
    expect(screen.getByText(V.BELOW_FLOOR)).toBeInTheDocument();
    expect(screen.getAllByText("Từ 50 thùng").length).toBeGreaterThan(0);
    expect(post.mock.calls[0]?.[1]).toEqual({
      customerId: "c1",
      lines: [
        {
          sku: "A",
          cartons: 60,
          cartonPrice: null,
          tiers: [
            { cartons: 20, cartonPrice: 600_000 },
            { cartons: 50, cartonPrice: 500_000 },
          ],
        },
      ],
    });
  });

  it("huỷ request cũ, bỏ câu trả lời muộn; xoá giá hỏi lại với giá trống", async () => {
    const user = userEvent.setup();
    let finish: ((value: ReturnType<typeof answer>) => void) | undefined;
    const { post } = mockApi("SALES_STAFF", {
      post: {
        [QUOTE_PRICE_CHECK.path]: (_params, body) => {
          const price = linePriceCheckInput.parse(body).lines[0]?.cartonPrice;
          if (price === 800000)
            return new Promise<ReturnType<typeof answer>>((resolve) => {
              finish = resolve;
            });
          return answer([tier("SKU", 20, price === null ? "NOT_PRICED" : "DISCRETION")]);
        },
      },
    });
    renderScreen(
      <Harness lines={[{ sku: "SKU", cartons: "20", cartonPrice: "800000" }]} />,
      "SALES_STAFF",
    );
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    const firstSignal = post.mock.calls[0]?.[2]?.signal;
    await user.click(screen.getByRole("button", { name: "Giá thứ hai" }));
    await user.click(screen.getByRole("button", { name: "Giá cuối" }));
    await waitFor(() => expect(screen.getByText(V.DISCRETION)).toBeInTheDocument());
    expect(firstSignal?.aborted).toBe(true);
    expect(post).toHaveBeenCalledTimes(2);
    expect(post.mock.calls[1]?.[1]).toMatchObject({ lines: [{ cartonPrice: 600000 }] });
    finish?.(answer([tier("SKU", 20, "AT_OR_ABOVE_SUGGESTED")]));
    await waitFor(() => expect(screen.queryByText(V.AT_OR_ABOVE_SUGGESTED)).toBeNull());
    await user.click(screen.getByRole("button", { name: "Xoá giá" }));
    await waitFor(() => expect(screen.getByText(V.NOT_PRICED)).toBeInTheDocument());
    expect(post.mock.calls.at(-1)?.[1]).toMatchObject({ lines: [{ cartonPrice: null }] });
  });

  it("chưa có giá vốn: kết luận của BE, ô Xin giá vốn của trang nhận SKU và các bậc thiếu", async () => {
    mockApi("SALES_STAFF", {
      post: { [QUOTE_PRICE_CHECK.path]: () => answer([tier("SKU", 20, "NO_COST", false)]) },
    });
    const renderAskCost = vi.fn<RenderAskCost>(() => <span>Nút xin giá vốn</span>);
    renderScreen(
      <Harness
        lines={[{ sku: "SKU", cartons: "20", cartonPrice: "" }]}
        renderAskCost={renderAskCost}
      />,
      "SALES_STAFF",
    );
    expect(await screen.findByText(V.NO_COST)).toBeInTheDocument();
    expect(screen.getByText("Nút xin giá vốn")).toBeInTheDocument();
    expect(renderAskCost).toHaveBeenLastCalledWith({
      sku: "SKU",
      cartons: [20],
      quoteId: "q1",
      disabled: undefined,
    });
    // No band: floor and suggested are blank, never a computed figure.
    expect(screen.getByTestId("line-0")).not.toHaveTextContent("550.000");
  });

  it("không có ô của trang: không hiện gì thêm", async () => {
    mockApi("SALES_STAFF", {
      post: { [QUOTE_PRICE_CHECK.path]: () => answer([tier("SKU", 20, "COST_EXPIRED", false)]) },
    });
    renderScreen(
      <Harness lines={[{ sku: "SKU", cartons: "20", cartonPrice: "" }]} />,
      "SALES_STAFF",
    );
    expect(await screen.findByText(V.COST_EXPIRED)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /giá vốn/i })).toBeNull();
  });

  it("kiểm giá lỗi: nút Thử lại gọi lại", async () => {
    const user = userEvent.setup();
    let calls = 0;
    const { post } = mockApi("SALES_STAFF", {
      post: {
        [QUOTE_PRICE_CHECK.path]: () => {
          calls += 1;
          if (calls === 1) throw new Error("down");
          return answer([tier("SKU", 20, "DISCRETION")]);
        },
      },
    });
    renderScreen(
      <Harness lines={[{ sku: "SKU", cartons: "20", cartonPrice: "600000" }]} />,
      "SALES_STAFF",
    );
    const retry = await screen.findByRole("button", { name: new RegExp(C.retry) });
    await user.click(retry);
    expect(await screen.findByText(V.DISCRETION)).toBeInTheDocument();
    expect(post).toHaveBeenCalledTimes(2);
  });

  it("không có quyền xem báo giá: không gọi", async () => {
    const { post } = mockApi("WAREHOUSE_STAFF", {});
    renderScreen(
      <Harness lines={[{ sku: "SKU", cartons: "20", cartonPrice: "600000" }]} />,
      "WAREHOUSE_STAFF",
    );
    await new Promise((resolve) => setTimeout(resolve, QUOTE_PRICE_CHECK.debounceMs + 50));
    expect(post).not.toHaveBeenCalled();
  });
});
