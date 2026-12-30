/**
 * ADR-0021 (BE PR #680; HOP-DONG-API 2026-12-18 §6.8): the quote form checks the whole draft in ONE
 * `POST /quotes/price-check` call, debounced, naming the pricing request and one price per line; each line shows the BE's
 * verdict under the price typed, then the floor and the suggested price.
 */
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useForm } from "react-hook-form";
import { afterEach, describe, expect, it, vi } from "vitest";

import { PRICE_CHECK_VERDICT_LABELS as V } from "@/constants/labels-quote-costing";
import { PRICE_CHECK_LABELS as C } from "@/constants/labels-quote-price-check";
import { QUOTE_PRICE_CHECK } from "@/constants/quote-costing";

import { Button } from "@/components/ui/button";

import { FloorCell, PriceVerdict, SuggestedCell } from "../components/form/LinePriceReference";
import { useDraftPriceCheck } from "../components/form/useLinePriceCheck";
import { linePriceCheckInput } from "../line-price-check-schemas";
import { mockApi, renderScreen } from "@/test/api-screen";

import { pricingRequest } from "../../pricing-request/__tests__/fixtures";

import type { Quote, QuoteFormValues } from "../types";

afterEach(() => vi.restoreAllMocks());

type Line = { sku: string; cartons: string; cartonPrice: string };

/** The quote the form edits: its request and one line per form line (ids `L1`, `L2`, …). */
const quoteOf = (lines: Line[], pricingRequestId: string | null = "pr1") =>
  ({
    pricingRequest: pricingRequestId
      ? { id: pricingRequestId, requestNumber: "YCG-1", revisionNo: 1, status: "COSTED" }
      : null,
    lines: lines.map((line, index) => ({
      id: `L${index + 1}`,
      sku: line.sku,
      pricingRequestLineId: index === 0 ? "PRL1" : null,
    })),
  }) as unknown as Pick<Quote, "pricingRequest" | "lines">;

function Harness({ lines, pricingRequestId }: { lines: Line[]; pricingRequestId?: string | null }) {
  const form = useForm<QuoteFormValues>({
    defaultValues: {
      lines: lines.map((line, index) => ({ lineId: `L${index + 1}`, ...line })),
    } as unknown as QuoteFormValues,
  });
  const check = useDraftPriceCheck(form, quoteOf(lines, pricingRequestId));
  return (
    <>
      <Button onClick={() => form.setValue("lines.0.cartonPrice", "700000")}>Giá thứ hai</Button>
      <Button onClick={() => form.setValue("lines.0.cartonPrice", "600000")}>Giá cuối</Button>
      <Button onClick={() => form.setValue("lines.0.cartonPrice", "")}>Xoá giá</Button>
      {lines.map((line, index) => (
        <div key={line.sku} data-testid={`line-${index}`}>
          <PriceVerdict check={check.lineAt(index)} />
          <FloorCell check={check.lineAt(index)} />
          <SuggestedCell check={check.lineAt(index)} />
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

/** `GET /pricing-requests/pr1`: the request the quote was drawn from, one line per SKU (`PRL-<sku>`). */
const requestRoute = (skus: string[]) => ({
  "/pricing-requests/pr1": () =>
    pricingRequest({
      id: "pr1",
      lines: skus.map((sku, index) => ({
        ...pricingRequest().lines[0]!,
        id: `PRL-${sku}`,
        lineNo: index + 1,
        sku,
      })),
    }),
});

describe("kiểm giá cả bản nháp (ADR-0021)", () => {
  it("báo giá cũ không có yêu cầu giá: không gọi", async () => {
    const { post } = mockApi("SALES_STAFF", {});
    renderScreen(
      <Harness
        lines={[{ sku: "SKU", cartons: "20", cartonPrice: "800000" }]}
        pricingRequestId={null}
      />,
      "SALES_STAFF",
    );
    await new Promise((resolve) => setTimeout(resolve, QUOTE_PRICE_CHECK.debounceMs + 50));
    expect(post).not.toHaveBeenCalled();
  });

  it("một lần gọi cho mọi dòng; giá sàn, giá đề xuất và kết luận của từng dòng", async () => {
    const { post } = mockApi("SALES_STAFF", {
      get: requestRoute(["A", "B", "SKU"]),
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
        pricingRequestId: "pr1",
        lines: [
          { lineId: "PRL1", cartonPrice: 500000 },
          // the quote response names no request line: matched by SKU on the request (a quote line id answers 422)
          { lineId: "PRL-B", cartonPrice: null },
        ],
      },
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
  });

  it("huỷ request cũ, bỏ câu trả lời muộn; xoá giá hỏi lại với giá trống", async () => {
    const user = userEvent.setup();
    let finish: ((value: ReturnType<typeof answer>) => void) | undefined;
    const { post } = mockApi("SALES_STAFF", {
      get: requestRoute(["A", "B", "SKU"]),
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

  it("chưa có giá vốn: kết luận của BE, không có giá sàn / giá đề xuất", async () => {
    mockApi("SALES_STAFF", {
      get: requestRoute(["A", "B", "SKU"]),
      post: { [QUOTE_PRICE_CHECK.path]: () => answer([tier("SKU", 20, "NO_COST", false)]) },
    });
    renderScreen(
      <Harness lines={[{ sku: "SKU", cartons: "20", cartonPrice: "" }]} />,
      "SALES_STAFF",
    );
    expect(await screen.findByText(V.NO_COST)).toBeInTheDocument();
    // No band: floor and suggested are blank, never a computed figure.
    expect(screen.getByTestId("line-0")).not.toHaveTextContent("550.000");
  });

  it("giá vốn hết hạn: không có nút xin giá vốn", async () => {
    mockApi("SALES_STAFF", {
      get: requestRoute(["A", "B", "SKU"]),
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
      get: requestRoute(["A", "B", "SKU"]),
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
