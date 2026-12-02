import { render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ASSISTANT_API, ASSISTANT_PERMISSIONS as P } from "@/constants/assistant";
import { ASSISTANT_UNKNOWN_LABEL } from "@/constants/labels-assistant";
import { ASSISTANT_TOOL_FALLBACK } from "@/constants/labels-assistant-chat";

import { mockAssistantApi, renderAssistant } from "../../__fixtures__/render";
import { todayFixture } from "../../__fixtures__/contract";
import { columnLabel, humanizeKey, lookingUpLabel, visibleColumns } from "../answer-labels";
import { AnswerTables } from "./AnswerTables";
import { PendingTurn } from "./PendingTurn";
import { TodayPanel } from "./TodayPanel";

afterEach(() => vi.restoreAllMocks());

describe("Nhãn của mã kỹ thuật (B17)", () => {
  it("tên trường lạ → chữ đọc được, không giữ camelCase / dấu chấm", () => {
    expect(columnLabel("orderNumber")).toBe("Mã đơn");
    expect(humanizeKey("hold.statusBeforeHold")).toBe("Hold status before hold");
    expect(columnLabel("lastMovedAt")).toBe("Last moved at");
  });
  it("bỏ cột mang UUID", () => {
    expect(visibleColumns(["id", "orderId", "line.id", "orderNumber", "identity"])).toEqual([
      "orderNumber",
      "identity",
    ]);
  });
  it("công cụ đã biết → cụm chữ, lạ → 'Đang tra dữ liệu…'", () => {
    expect(lookingUpLabel("getStockLevels")).toBe("Đang tra tồn kho…");
    expect(lookingUpLabel("newTool")).toBe(ASSISTANT_TOOL_FALLBACK);
  });
});

describe("AnswerTables", () => {
  it("tên bảng / cột là nhãn, không cột id, cột số căn phải", () => {
    render(
      <AnswerTables
        tables={[
          {
            key: "getStockLevels.warehouses",
            tool: "getStockLevels",
            columns: ["id", "sku", "onHand"],
            rows: [{ id: "018f0000-0000-7000-8000-000000000001", sku: "CUP-A", onHand: 10 }],
            total: 1,
            truncated: false,
          },
        ]}
      />,
    );
    const table = screen.getByRole("table", { name: "Tồn kho" });
    const headers = within(table).getAllByRole("columnheader");
    expect(headers.map((h) => h.textContent)).toEqual(["SKU", "Tồn thực tế"]);
    expect(headers[1]).toHaveClass("text-right");
    expect(screen.queryByText(/018f0000/)).toBeNull();
    expect(screen.queryByText("getStockLevels.warehouses")).toBeNull();
  });
});

describe("TodayPanel", () => {
  it("mọi phần có tiêu đề tiếng Việt, khoá lạ → 'Khác', không hiện khoá thô", async () => {
    mockAssistantApi([P.conversationsRead], {
      get: {
        [ASSISTANT_API.today]: () => ({
          ...todayFixture,
          sections: [
            ...todayFixture.sections,
            { key: "brandNewSection", tool: "x", outcome: "OK", table: null, note: null },
          ],
        }),
      },
    });
    renderAssistant(<TodayPanel enabled />);
    expect(await screen.findByRole("heading", { name: "Đơn đang bị giữ" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Phiếu nhận chờ cất hàng" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: ASSISTANT_UNKNOWN_LABEL })).toBeInTheDocument();
    expect(screen.queryByText("heldOrders")).toBeNull();
    expect(screen.queryByText("receiptsToPutAway")).toBeNull();
  });
});

describe("PendingTurn", () => {
  it("dòng 'Đang tra …' dùng nhãn công cụ, không tên thô", () => {
    render(
      <ol>
        <PendingTurn
          sending={{
            pending: true,
            question: "Còn bao nhiêu CUP-A?",
            tools: [
              { tool: "getStockLevels", outcome: "OK" },
              { tool: "unknownTool", outcome: null },
            ],
            partial: "",
            error: null,
          }}
        />
      </ol>,
    );
    expect(screen.getByText("Đang tra tồn kho…")).toBeInTheDocument();
    expect(screen.getByText(ASSISTANT_TOOL_FALLBACK)).toBeInTheDocument();
    expect(screen.queryByText(/getStockLevels|unknownTool/)).toBeNull();
  });
});
