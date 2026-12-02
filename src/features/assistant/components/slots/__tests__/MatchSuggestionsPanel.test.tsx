import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ASSISTANT_API, ASSISTANT_PERMISSIONS } from "@/constants/assistant";

import { ApiError } from "@/lib/api/error";

import { matchSuggestionsFixture } from "../../../__fixtures__/contract";
import { assistantCalls, mockAssistantApi, renderAssistant } from "../../../__fixtures__/render";
import { MatchSuggestionsPanel } from "../MatchSuggestionsPanel";

import type { PermissionCode } from "@/lib/auth/me-permissions";

afterEach(() => vi.restoreAllMocks());

const TX = matchSuggestionsFixture.transaction.id;
const URL = ASSISTANT_API.matchSuggestions(TX);
const TITLE = "Gợi ý khớp (trợ lý)";
const ACCOUNTANT: PermissionCode[] = [ASSISTANT_PERMISSIONS.matchSuggestions];
const [first] = matchSuggestionsFixture.suggestions;
const suggestion = (patch: Record<string, unknown>) => ({ ...first, ...patch });

function setup(
  handler: () => unknown = () => matchSuggestionsFixture,
  permissions: readonly PermissionCode[] = ACCOUNTANT,
  flag = true,
) {
  const onPick = vi.fn();
  const spy = mockAssistantApi(permissions, { get: { [URL]: handler } });
  renderAssistant(<MatchSuggestionsPanel transactionId={TX} onPick={onPick} />, { flag });
  return { ...spy, onPick };
}

describe("MatchSuggestionsPanel (contract §2.1)", () => {
  it("gợi ý: số hợp đồng (link), điểm, lý do; Chọn → onPick có customerId", async () => {
    const { onPick } = setup();
    const panel = await screen.findByRole("region", { name: TITLE });
    expect(await within(panel).findByText("100/100")).toBeInTheDocument();
    expect(within(panel).getByRole("link", { name: "HD-20261117-000123-1" })).toHaveAttribute(
      "href",
      first?.href ?? "",
    );
    expect(within(panel).getByText("Nội dung có số hợp đồng")).toBeInTheDocument();
    expect(within(panel).getByText("SO-20261117-0123").className).toContain("font-mono");
    expect(within(panel).queryByText(/Có nhiều đợt giống nhau/)).not.toBeInTheDocument();
    await userEvent.click(
      within(panel).getByRole("button", { name: /^Chọn HD-20261117-000123-1/ }),
    );
    expect(onPick).toHaveBeenCalledWith({
      customerId: first?.customerId,
      installmentId: first?.installmentId,
    });
  });

  it("thiếu customerId (trước BE-1) → onPick với customerId null", async () => {
    const { onPick } = setup(() => ({
      ...matchSuggestionsFixture,
      suggestions: [suggestion({ customerId: undefined })],
    }));
    await userEvent.click(await screen.findByRole("button", { name: /^Chọn / }));
    expect(onPick).toHaveBeenCalledWith({ customerId: null, installmentId: first?.installmentId });
  });

  it("ambiguous → cảnh báo; AMOUNT_ABOVE_DUE vẫn hiện chip; tối đa 3 gợi ý", async () => {
    setup(() => ({
      ...matchSuggestionsFixture,
      ambiguous: true,
      suggestions: [1, 2, 3, 4].map((n) =>
        suggestion({
          installmentId: `i-${n}`,
          contractNumber: `HD-${n}`,
          score: 40,
          reasons: ["AMOUNT_ABOVE_DUE"],
        }),
      ),
    }));
    expect(
      await screen.findByText("Có nhiều đợt giống nhau, kiểm kỹ trước khi gán"),
    ).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /^Chọn / })).toHaveLength(3);
    expect(screen.getAllByText("Nhiều hơn số còn phải thu")).toHaveLength(3);
  });

  it("không có gợi ý → câu rỗng", async () => {
    setup(() => ({ ...matchSuggestionsFixture, suggestions: [] }));
    expect(await screen.findByText("Trợ lý chưa thấy đợt nào khớp")).toBeInTheDocument();
  });

  it("lỗi 5xx → câu báo + Thử lại", async () => {
    setup(() => {
      throw new ApiError(500, "INTERNAL_ERROR", "");
    });
    expect(await screen.findByRole("alert")).toHaveTextContent("Không tải được dữ liệu của trợ lý");
  });

  it("403 → khối tự ẩn", async () => {
    const { get } = setup(() => {
      throw new ApiError(403, "FORBIDDEN", "Access denied");
    });
    await waitFor(() => {
      expect(assistantCalls(get)).toBe(1);
      expect(screen.queryByLabelText("Đang tìm đợt khớp")).not.toBeInTheDocument();
    });
    expect(screen.queryByRole("region", { name: TITLE })).not.toBeInTheDocument();
  });

  it.each<[string, PermissionCode[], number]>([
    ["Sale", ["sales-orders:READ"], 0],
    ["Kho", ["inventory-stock-packages:READ"], 0],
    ["Kế toán", ACCOUNTANT, 1],
  ])("phân quyền: %s → %i lệnh gọi", async (_name, permissions, calls) => {
    const { get } = setup(() => matchSuggestionsFixture, permissions);
    if (calls > 0) await screen.findByRole("region", { name: TITLE });
    else await waitFor(() => expect(get).toHaveBeenCalled());
    expect(assistantCalls(get)).toBe(calls);
  });

  it("cờ tắt: không render, không lệnh mạng", async () => {
    const { get } = setup(() => matchSuggestionsFixture, ACCOUNTANT, false);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(screen.queryByRole("region", { name: TITLE })).not.toBeInTheDocument();
    expect(assistantCalls(get)).toBe(0);
  });
});
