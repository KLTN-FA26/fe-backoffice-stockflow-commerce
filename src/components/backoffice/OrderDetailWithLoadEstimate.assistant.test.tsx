/**
 * Khe trợ lý của chi tiết đơn (kế hoạch v2 FE-4a): chỗ ghép đưa "Vì sao đơn chưa chạy?" vào `assistantSlot` của
 * `OrderDetail`. Cờ `ASSISTANT_UI` tắt (mặc định) → màn đơn y như trước, không lệnh nào tới `/assistant`.
 */
import { act, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ASSISTANT_API, ASSISTANT_PERMISSIONS } from "@/constants/assistant";
import { DETAIL_PATH, HISTORY_PATH } from "@/features/order/__fixtures__/detail";
import { apiOrder, apiOrderAt } from "@/features/order/__fixtures__/order";
import {
  mockOrderApiGet,
  ORDER_PERMISSION_SETS,
  renderOrderScreen,
} from "@/features/order/__fixtures__/render";
import { AssistantUiProvider } from "@/providers/assistant-ui";

import { OrderDetailWithLoadEstimate } from "./OrderDetailWithLoadEstimate";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

afterEach(() => vi.restoreAllMocks());

const NEXT_STEPS = ASSISTANT_API.nextSteps(apiOrder.orderNumber);
const nextSteps = {
  orderNumber: apiOrder.orderNumber,
  status: "CONFIRMED",
  statusLabel: "Đã xác nhận",
  blockers: [
    {
      code: "AWAITING_RELEASE",
      waitingOn: "WAREHOUSE",
      title: "Chờ quản lý kho xuất đợt",
      batchSeq: 1,
    },
  ],
  notChecked: [],
  movingNormally: false,
  blockersTruncated: false,
};

async function renderScreen(flag: boolean) {
  const get = mockOrderApiGet(
    [...ORDER_PERMISSION_SETS.readOnly, ASSISTANT_PERMISSIONS.nextSteps],
    {
      [DETAIL_PATH]: () => apiOrderAt("CONFIRMED"),
      [HISTORY_PATH]: () => [],
      [NEXT_STEPS]: () => nextSteps,
    },
  );
  await act(async () => {
    renderOrderScreen(
      <AssistantUiProvider value={flag}>
        <OrderDetailWithLoadEstimate params={Promise.resolve({ id: apiOrder.orderId })} />
      </AssistantUiProvider>,
    );
  });
  return get;
}

const assistantCalls = (get: Awaited<ReturnType<typeof renderScreen>>) =>
  get.mock.calls.filter(([url]) => url.startsWith("/assistant")).length;

describe("OrderDetailWithLoadEstimate — khe trợ lý", () => {
  it("cờ bật + sales-orders:READ → khối 'Vì sao đơn chưa chạy?' ngay sau khung hồ sơ, trước thanh tab", async () => {
    await renderScreen(true);
    const panel = await screen.findByRole("region", { name: "Vì sao đơn chưa chạy?" });
    expect(await within(panel).findByText("Chờ quản lý kho xuất đợt")).toBeInTheDocument();
    expect(within(panel).getByText("Chờ kho")).toBeInTheDocument();
    // Chủ dự án chốt: trước thanh tab, sau khung hồ sơ đơn
    const tabs = screen.getByRole("tablist");
    expect(tabs.compareDocumentPosition(panel) & Node.DOCUMENT_POSITION_PRECEDING).toBeTruthy();
    const profile = screen.getByRole("region", { name: "Hồ sơ đơn hàng" });
    expect(profile.compareDocumentPosition(panel) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("cờ tắt → không có khối, không lệnh mạng tới /assistant", async () => {
    const get = await renderScreen(false);
    await screen.findByRole("heading", { name: apiOrder.orderNumber });
    await waitFor(() => expect(get).toHaveBeenCalled());
    expect(screen.queryByRole("region", { name: "Vì sao đơn chưa chạy?" })).not.toBeInTheDocument();
    expect(assistantCalls(get)).toBe(0);
  });
});
