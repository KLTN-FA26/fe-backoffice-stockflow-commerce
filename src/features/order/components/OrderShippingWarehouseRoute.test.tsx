/**
 * QUYET-DINH 18/12 bước 7-8 (HOP-DONG-API §8.1-8.2): đơn từ yêu cầu xin giá buộc theo phương án đã khoá — thẻ "Kho xuất"
 * chỉ đọc, không có nút chọn kho; Sale không thấy xưởng in; Điều phối thấy xưởng và "Xin đổi phương án". Đơn không có yêu
 * cầu xin giá: chỉ Điều phối chọn kho tay.
 */
import { act, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ORDER_ROUTE_CHANGE_LINK } from "@/constants/labels-order-route";

import { OrderDetail } from "./OrderDetail";

import { DETAIL_PATH, HISTORY_PATH } from "../__fixtures__/detail";
import { apiOrder, apiOrderAt } from "../__fixtures__/order";
import {
  mockOrderApiGet,
  openOrderDetailTabInFile,
  renderOrderScreen,
} from "../__fixtures__/render";
import {
  apiCoverage,
  apiOptions,
  apiRoute,
  COVERAGE_PATH,
  OPTIONS_PATH,
  ROUTE_PATH,
  SHIPPING_PERMISSION_SETS,
} from "../__fixtures__/shipping-warehouse";

import type { PermissionCode } from "@/lib/auth";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

afterEach(() => vi.restoreAllMocks());

async function renderCard(permissions: readonly PermissionCode[], route?: unknown) {
  mockOrderApiGet(permissions, {
    [DETAIL_PATH]: () => apiOrderAt("CONFIRMED"),
    [HISTORY_PATH]: () => [],
    [COVERAGE_PATH]: () =>
      apiCoverage([
        [8, 8],
        [4, 4],
      ]),
    [OPTIONS_PATH]: () => apiOptions(),
    ...(route ? { [ROUTE_PATH]: () => route } : {}),
  });
  await act(async () => {
    renderOrderScreen(<OrderDetail params={Promise.resolve({ id: apiOrder.orderId })} />);
  });
  await screen.findByRole("heading", { name: apiOrder.orderNumber });
  return screen.findByRole("region", { name: "Kho xuất" });
}

openOrderDetailTabInFile("delivery");

describe("thẻ Kho xuất — đơn theo phương án đã khóa", () => {
  it("Sale: kho của phương án chỉ đọc, không xưởng in, không chọn kho, không xin đổi", async () => {
    const card = await renderCard(SHIPPING_PERMISSION_SETS.sale, apiRoute({ producers: false }));
    const route = await within(card).findByRole("group", { name: "Phương án đã khóa" });
    expect(route).toHaveTextContent("Kho Hà Nội (HN01)");
    expect(route).toHaveTextContent("YCG-20261221-0001");
    expect(within(card).queryByText(/In Minh Phát/)).toBeNull();
    expect(within(card).queryByRole("button", { name: /kho xuất/ })).toBeNull();
    expect(within(card).queryByRole("link", { name: "Xin đổi phương án" })).toBeNull();
  });

  it("Điều phối: thấy xưởng in theo dòng và link xin đổi, không có nút chọn kho", async () => {
    const card = await renderCard(SHIPPING_PERMISSION_SETS.coordinator, apiRoute());
    const route = await within(card).findByRole("group", { name: "Phương án đã khóa" });
    expect(route).toHaveTextContent("In Minh Phát (IN-MP)");
    expect(route).toHaveTextContent("In Hà An (IN-HA)");
    expect(within(card).getByRole("link", { name: "Xin đổi phương án" })).toHaveAttribute(
      "href",
      ORDER_ROUTE_CHANGE_LINK("7a000000-0000-4000-8000-0000000000p1"),
    );
    expect(within(card).queryByRole("button", { name: /kho xuất/ })).toBeNull();
  });

  it("đã có yêu cầu đổi đang mở → không xin thêm, báo đang xin đổi", async () => {
    const card = await renderCard(
      SHIPPING_PERMISSION_SETS.coordinator,
      apiRoute({ patch: { openRouteChange: { id: "rc-1", status: "REQUESTED" } } }),
    );
    expect(await within(card).findByText("Đang xin đổi")).toBeInTheDocument();
    expect(within(card).queryByRole("link", { name: "Xin đổi phương án" })).toBeNull();
  });
});

describe("thẻ Kho xuất — đơn không có yêu cầu xin giá", () => {
  it("Sale chỉ đọc: không còn nút chọn kho (quyền đã chuyển sang Điều phối)", async () => {
    const card = await renderCard(SHIPPING_PERMISSION_SETS.sale);
    expect(await within(card).findByText("Kho xuất: HCM01")).toBeInTheDocument();
    expect(within(card).queryByRole("button", { name: /kho xuất/ })).toBeNull();
    expect(within(card).queryByRole("group", { name: "Phương án đã khóa" })).toBeNull();
  });

  it("Điều phối chọn / đổi kho tay như trước", async () => {
    const card = await renderCard(SHIPPING_PERMISSION_SETS.coordinator);
    expect(
      await within(card).findByText("Đã giữ hàng ở kho này nên không đổi sang kho khác được."),
    ).toBeInTheDocument();
  });
});
